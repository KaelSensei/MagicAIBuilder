/**
 * A list shared by its owner, and the givers' use cases on it, everything in memory: what the tests
 * of the use cases, of the routes and of the owner's side start from.
 *
 * @module collection/wanted/gifts/reservations/testing/reservation-world
 */
import { makeGiftLink } from "@/lib/collection/wanted/gifts/gift-link";
import { giftRef } from "@/lib/collection/wanted/gifts/gift-ref";
import {
  makeGiftReservations,
  type GiftReservations,
} from "@/lib/collection/wanted/gifts/reservations/gift-reservations";
import { inMemoryGiftSettingsStore } from "@/lib/collection/wanted/gifts/testing/in-memory-gift-settings-store";
import { inMemoryWantedItemStore } from "@/lib/collection/wanted/testing/in-memory-wanted-item-store";
import { aWish } from "@/lib/collection/wanted/testing/wanted-item-store-contract";
import { inMemoryGiftReservationStore } from "./in-memory-gift-reservation-store";

export const OWNER = "ana";
export const TOKEN = "gift-token-1";
const DAY_MS = 24 * 60 * 60 * 1000;

/** @returns a list of Ana's whose link is on, with one card, "Sol Ring", in two copies */
export async function aSharedList() {
  let now = new Date("2026-12-29T10:00:00.000Z");
  let tokens = 0;
  const settings = inMemoryGiftSettingsStore();
  const items = inMemoryWantedItemStore();
  const held = inMemoryGiftReservationStore({ settings, items: items.store });
  const link = makeGiftLink({
    settings,
    newToken: () => {
      tokens += 1;
      return `gift-token-${tokens}`;
    },
    now: () => now,
  });
  const reservations: GiftReservations = makeGiftReservations({
    settings,
    store: held.store,
    now: () => now,
  });
  const add = async (name: string, quantity = 1) => {
    const { item } = await items.store.add(
      OWNER,
      aWish(name, { quantity }),
      null
    );
    return item.id;
  };
  await link.change(OWNER, { action: "open" });
  const ringId = await add("Sol Ring", 2);

  return {
    settings,
    items: items.store,
    store: held.store,
    link,
    reservations,
    ringId,
    ring: giftRef(TOKEN, ringId),
    /** Puts a card on the list. @returns its id, which its page never gives */
    add,
    now: () => now,
    wait: (days: number) => {
      now = new Date(now.getTime() + days * DAY_MS);
    },
  };
}
export type SharedListWorld = Awaited<ReturnType<typeof aSharedList>>;
