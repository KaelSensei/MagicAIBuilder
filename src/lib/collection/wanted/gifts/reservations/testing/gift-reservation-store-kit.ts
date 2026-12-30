/**
 * What the cases of the `GiftReservationStore` contract share: the store under test with the owner's
 * side beside it, and the lists and reservations they start from.
 *
 * @module collection/wanted/gifts/reservations/testing/gift-reservation-store-kit
 */
import { randomUUID } from "node:crypto";
import type { GiftSettingsStore } from "@/lib/collection/wanted/gifts/gift-settings-store";
import type {
  GiftReservationStore,
  NewReservation,
} from "@/lib/collection/wanted/gifts/reservations/gift-reservation-store";
import type { Giver } from "@/lib/collection/wanted/gifts/reservations/reservation";
import { aWish } from "@/lib/collection/wanted/testing/wanted-item-store-contract";
import type { WantedItemStore } from "@/lib/collection/wanted/wanted-item-store";

/** A store under test, with the owner's side beside it. */
export interface GiftReservationStoreHarness {
  readonly store: GiftReservationStore;
  readonly settings: GiftSettingsStore;
  readonly items: WantedItemStore;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
  readonly deleteAccount: (userId: string) => Promise<void>;
}

/** One promise of the port. */
export interface GiftReservationStoreCase {
  readonly name: string;
  readonly run: (harness: GiftReservationStoreHarness) => Promise<void>;
}

export const NOW = new Date("2026-12-29T10:00:00.000Z");
/** A giver without an account, in a browser of their own. */
export const aBrowser = (): Giver => ({
  accountId: null,
  keyHash: randomUUID(),
});

/** A list with its link on. */
export async function shared(
  { settings, items, seedAccount }: GiftReservationStoreHarness,
  names: readonly string[]
) {
  const ownerId = await seedAccount();
  const token = randomUUID();
  await settings.open(ownerId, token);
  const ids: string[] = [];
  for (const name of names) {
    const { item } = await items.add(
      ownerId,
      aWish(name, { quantity: 2 }),
      ids.at(-1) ?? null
    );
    ids.push(item.id);
  }
  return { ownerId, token, ids };
}

/** One copy, by this giver. */
export const aReservation = (
  giftId: string,
  giver: Giver,
  over: Partial<NewReservation> = {}
): NewReservation => ({
  giftId,
  cardName: "Sol Ring",
  copies: 1,
  reserverId: giver.accountId,
  keyHash: giver.accountId === null ? giver.keyHash : null,
  linkHash: "link-hash",
  createdAt: NOW,
  ...over,
});

/** Reserves, and fails the test when it is refused. @returns the reservation's id */
export async function reserve(
  store: GiftReservationStore,
  token: string,
  wish: NewReservation
): Promise<string> {
  const made = await store.atList(token, (desk) => desk.add(wish));
  if (!made) throw new Error("The reservation was refused");
  return made.id;
}

/** What the owner does by unticking "Open to gifts". */
export async function closeToGifts(
  items: WantedItemStore,
  ownerId: string,
  id: string
): Promise<void> {
  const held = await items.find(ownerId, id);
  if (!held) throw new Error("No such item");
  const { version, item } = held;
  await items.change(ownerId, { id, version }, { ...item, forGifts: false });
}
