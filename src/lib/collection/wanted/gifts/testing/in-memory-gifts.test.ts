/** Runs the contracts of the gift settings and the gift items against the in-memory fakes. */
import { describe, it } from "vitest";
import { inMemoryWantedItemStore } from "@/lib/collection/wanted/testing/in-memory-wanted-item-store";
import { GIFT_ITEMS_CASES } from "./gift-items-contract";
import { GIFT_SETTINGS_STORE_CASES } from "./gift-settings-store-contract";
import { inMemoryGiftItems } from "./in-memory-gift-items";
import { inMemoryGiftSettingsStore } from "./in-memory-gift-settings-store";

function accounts() {
  let seeded = 0;
  return async () => {
    seeded += 1;
    return `user-${seeded}`;
  };
}

describe("in-memory gift settings store, contract", () => {
  it.each(GIFT_SETTINGS_STORE_CASES)("$name", ({ run }) =>
    run({ store: inMemoryGiftSettingsStore(), seedAccount: accounts() })
  );
});

describe("in-memory gift items, contract", () => {
  it.each(GIFT_ITEMS_CASES)("$name", ({ run }) => {
    const { store } = inMemoryWantedItemStore();
    return run({
      store,
      gifts: inMemoryGiftItems(store),
      seedAccount: accounts(),
    });
  });
});
