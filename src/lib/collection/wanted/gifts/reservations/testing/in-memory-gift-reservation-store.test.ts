/** Runs the contract of the gift reservations against the in-memory fake. */
import { describe, it } from "vitest";
import { inMemoryGiftSettingsStore } from "@/lib/collection/wanted/gifts/testing/in-memory-gift-settings-store";
import { inMemoryWantedItemStore } from "@/lib/collection/wanted/testing/in-memory-wanted-item-store";
import { GIFT_RESERVATION_STORE_CASES } from "./gift-reservation-store-contract";
import { inMemoryGiftReservationStore } from "./in-memory-gift-reservation-store";

describe("in-memory gift reservation store, contract", () => {
  it.each(GIFT_RESERVATION_STORE_CASES)("$name", ({ run }) => {
    const settings = inMemoryGiftSettingsStore();
    const items = inMemoryWantedItemStore();
    const reservations = inMemoryGiftReservationStore({
      settings,
      items: items.store,
    });
    let seeded = 0;
    return run({
      store: reservations.store,
      settings,
      items: items.store,
      seedAccount: async () => {
        seeded += 1;
        return `user-${seeded}`;
      },
      deleteAccount: async (userId) => {
        items.deleteAccount(userId);
        settings.deleteAccount(userId);
        reservations.deleteAccount(userId);
      },
    });
  });
});
