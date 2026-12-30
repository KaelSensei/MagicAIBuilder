/**
 * What every `GiftReservationStore` must do, as cases any adapter's test file runs (ADR 0005): what
 * givers do here, what the owner does in `gift-reservation-owner-cases.ts`.
 *
 * @module collection/wanted/gifts/reservations/testing/gift-reservation-store-contract
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import type { ReservationDesk } from "@/lib/collection/wanted/gifts/reservations/gift-reservation-store";
import type { Giver } from "@/lib/collection/wanted/gifts/reservations/reservation";
import { aWish } from "@/lib/collection/wanted/testing/wanted-item-store-contract";
import { OWNER_CASES } from "./gift-reservation-owner-cases";
import {
  aBrowser,
  aReservation,
  closeToGifts,
  NOW,
  reserve,
  shared,
  type GiftReservationStoreCase,
} from "./gift-reservation-store-kit";

const NOBODY: Giver = { accountId: null, keyHash: null };

const byName = (
  a: { readonly cardName: string },
  b: { readonly cardName: string }
) => a.cardName.localeCompare(b.cardName);

/** The cases every adapter runs. */
export const GIFT_RESERVATION_STORE_CASES: readonly GiftReservationStoreCase[] =
  [
    {
      name: "reads the cards open to gifts of the list behind a link, and nothing behind another",
      run: async (harness) => {
        const { store, items } = harness;
        const { ownerId, token, ids } = await shared(harness, ["A", "B"]);
        await items.add(ownerId, aWish("C", { forGifts: false }), null);

        const board = await store.read(token);

        expect(board?.list).toMatchObject({
          ownerId,
          token,
          round: 0,
          resetAt: null,
        });
        expect(board?.gifts.toSorted(byName)).toEqual([
          { id: ids[0], cardName: "A", copies: 2 },
          { id: ids[1], cardName: "B", copies: 2 },
        ]);
        expect(board?.made).toEqual([]);
        expect(await store.read(randomUUID())).toBeNull();
        expect(await store.atList(randomUUID(), async () => "ran")).toBeNull();
      },
    },
    {
      name: "keeps a reservation as it was made, on its own list alone",
      run: async (harness) => {
        const { store } = harness;
        const hers = await shared(harness, ["A"]);
        const his = await shared(harness, ["A"]);
        const giver = aBrowser();
        const wish = aReservation(hers.ids[0], giver, { copies: 2 });

        const id = await reserve(store, hers.token, wish);

        const { giftId, ...kept } = wish;
        expect((await store.read(hers.token))?.made).toEqual([
          {
            id,
            giftId,
            ...kept,
            state: "active",
            round: 0,
            isOnThePage: true,
            renewedAt: null,
          },
        ]);
        expect((await store.read(his.token))?.made).toEqual([]);
        // A card of another list is no card of this one.
        expect(
          await store.atList(his.token, (desk) => desk.add(wish))
        ).toBeNull();
      },
    },
    {
      name: "lets one giver at a time decide, so that the last copy is taken once",
      run: async (harness) => {
        const { store } = harness;
        const { token, ids } = await shared(harness, ["A"]);
        const takeTheLast = (desk: ReservationDesk) =>
          desk.made.length > 0
            ? Promise.resolve(null)
            : desk.add(aReservation(ids[0], aBrowser(), { copies: 2 }));

        const answers = await Promise.all(
          Array.from({ length: 6 }, () => store.atList(token, takeTheLast))
        );

        expect(answers.filter((made) => made !== null)).toHaveLength(1);
        expect((await store.read(token))?.made).toHaveLength(1);
      },
    },
    {
      name: "stores nothing of a work that throws",
      run: async (harness) => {
        const { store } = harness;
        const { token, ids } = await shared(harness, ["A"]);
        const failure = new Error("stopped");
        await expect(
          store.atList(token, async (desk) => {
            await desk.add(aReservation(ids[0], aBrowser()));
            throw failure;
          })
        ).rejects.toBe(failure);
        expect((await store.read(token))?.made).toEqual([]);
      },
    },
    {
      name: "refuses a card that was removed or closed to gifts since it was read",
      run: async (harness) => {
        const { store, items } = harness;
        const { ownerId, token, ids } = await shared(harness, ["A", "B"]);
        const [removed, closed] = await Promise.all([
          store.atList(token, async (desk) => {
            await items.remove(ownerId, ids[0]);
            return { made: await desk.add(aReservation(ids[0], aBrowser())) };
          }),
          store.atList(token, async (desk) => {
            await closeToGifts(items, ownerId, ids[1]);
            return { made: await desk.add(aReservation(ids[1], aBrowser())) };
          }),
        ]);
        expect(removed).toEqual({ made: null });
        expect(closed).toEqual({ made: null });
      },
    },
    {
      name: "changes a reservation for its giver, the link on or off",
      run: async (harness) => {
        const { store, settings } = harness;
        const { ownerId, token, ids } = await shared(harness, ["A"]);
        const giver = aBrowser();
        const id = await reserve(store, token, aReservation(ids[0], giver));
        await settings.close(ownerId);

        const seen = await store.atReservation(
          id,
          giver,
          async (desk, held) => {
            await desk.update(id, { state: "bought" });
            await desk.update(id, { renewedAt: NOW });
            await desk.update(id, {});
            return { token: held.list.token, state: held.reservation.state };
          }
        );

        expect(seen).toEqual({ token: null, state: "active" });
        expect(await store.heldBy(giver)).toMatchObject([
          { reservation: { id, state: "bought", renewedAt: NOW } },
        ]);
      },
    },
    {
      name: "gives a reservation to nobody but its giver, and never to the list's owner",
      run: async (harness) => {
        const { store, seedAccount } = harness;
        const { ownerId, token, ids } = await shared(harness, ["A"]);
        const ben = { accountId: await seedAccount(), keyHash: null };
        const browser = aBrowser();
        const his = await reserve(store, token, aReservation(ids[0], ben));
        const guest = await reserve(
          store,
          token,
          aReservation(ids[0], browser)
        );
        const ran = async () => "ran";

        expect(await store.atReservation(his, ben, ran)).toBe("ran");
        expect(await store.atReservation(guest, browser, ran)).toBe("ran");
        // A giver who signed in keeps what their browser reserved before.
        const both = { ...ben, keyHash: browser.keyHash };
        expect(await store.atReservation(guest, both, ran)).toBe("ran");
        expect(await store.heldBy(both)).toHaveLength(2);

        expect(await store.atReservation(his, browser, ran)).toBeNull();
        expect(await store.atReservation(guest, ben, ran)).toBeNull();
        expect(await store.atReservation(his, NOBODY, ran)).toBeNull();
        expect(await store.atReservation(randomUUID(), ben, ran)).toBeNull();
        expect(await store.heldBy(aBrowser())).toEqual([]);
        expect(await store.heldBy(NOBODY)).toEqual([]);

        // The owner, in the browser that reserved before they signed in.
        const owner = { accountId: ownerId, keyHash: browser.keyHash };
        expect(await store.atReservation(guest, owner, ran)).toBeNull();
        expect(await store.heldBy(owner)).toEqual([]);
      },
    },
    {
      name: "forgets a released one, and gives the rest the newest first with their lists",
      run: async (harness) => {
        const { store } = harness;
        const hers = await shared(harness, ["A", "B"]);
        const his = await shared(harness, ["C"]);
        const giver = aBrowser();
        const at = (day: number) => ({
          createdAt: new Date(NOW.getTime() + day * 1000),
        });
        const first = await reserve(
          store,
          hers.token,
          aReservation(hers.ids[0], giver, at(1))
        );
        const last = await reserve(
          store,
          his.token,
          aReservation(his.ids[0], giver, at(3))
        );
        const released = await reserve(
          store,
          hers.token,
          aReservation(hers.ids[1], giver, at(2))
        );
        await store.atReservation(released, giver, (desk) =>
          desk.update(released, { state: "released" })
        );

        expect(await store.heldBy(giver)).toMatchObject([
          { list: { token: his.token }, reservation: { id: last } },
          { list: { token: hers.token }, reservation: { id: first } },
        ]);
        expect((await store.read(hers.token))?.made).toMatchObject([
          { id: first },
        ]);
      },
    },
    ...OWNER_CASES,
  ];
