/**
 * Gift settings in memory: the fake of `GiftSettingsStore`.
 *
 * @module collection/wanted/gifts/testing/in-memory-gift-settings-store
 */
import {
  GIFT_DEFAULTS,
  type GiftSettings,
} from "@/lib/collection/wanted/gifts/gift-settings";
import type { GiftSettingsStore } from "@/lib/collection/wanted/gifts/gift-settings-store";

/** @returns a store in which nobody shares anything */
export function inMemoryGiftSettingsStore(): GiftSettingsStore {
  const settings = new Map<string, GiftSettings>();
  const of = (userId: string) => settings.get(userId) ?? GIFT_DEFAULTS;
  const keep = (userId: string, change: Partial<GiftSettings>) =>
    void settings.set(userId, { ...of(userId), ...change });

  return {
    find: async (userId) => of(userId),
    open: async (userId, token) =>
      keep(userId, { token: of(userId).token ?? token }),
    replace: async (userId, { current, next }) => {
      if (of(userId).token === current) keep(userId, { token: next });
    },
    close: async (userId) => keep(userId, { token: null }),
    setShowPrices: async (userId, showPrices) => keep(userId, { showPrices }),
    behind: async (token) => {
      const shared = [...settings].find(([, kept]) => kept.token === token);
      return shared
        ? { ownerId: shared[0], showPrices: shared[1].showPrices }
        : null;
    },
  };
}
