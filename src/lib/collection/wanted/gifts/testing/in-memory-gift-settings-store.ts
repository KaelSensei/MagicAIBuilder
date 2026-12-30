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
import type { ReservedList } from "@/lib/collection/wanted/gifts/reservations/gift-reservation-store";

/** The fake, and what the same rows tell the givers' side. */
export interface InMemoryGiftSettingsStore extends GiftSettingsStore {
  /** The lists of the players who chose something. */
  readonly lists: () => readonly ReservedList[];
  readonly deleteAccount: (userId: string) => void;
}

interface Row extends GiftSettings {
  readonly round: number;
  readonly resetAt: Date | null;
}

const NEW_ROW: Row = { ...GIFT_DEFAULTS, round: 0, resetAt: null };

/** @returns a store in which nobody shares anything */
export function inMemoryGiftSettingsStore(): InMemoryGiftSettingsStore {
  const rows = new Map<string, Row>();
  const of = (userId: string) => rows.get(userId) ?? NEW_ROW;
  const keep = (userId: string, change: Partial<Row>) =>
    void rows.set(userId, { ...of(userId), ...change });

  return {
    find: async (userId) => {
      const { token, showPrices } = of(userId);
      return { token, showPrices };
    },
    open: async (userId, token) =>
      keep(userId, { token: of(userId).token ?? token }),
    replace: async (userId, { current, next }) => {
      if (of(userId).token === current) keep(userId, { token: next });
    },
    close: async (userId) => keep(userId, { token: null }),
    setShowPrices: async (userId, showPrices) => keep(userId, { showPrices }),
    clearReservations: async (userId, at) =>
      keep(userId, { round: of(userId).round + 1, resetAt: at }),
    behind: async (token) => {
      const shared = [...rows].find(([, kept]) => kept.token === token);
      return shared
        ? { ownerId: shared[0], showPrices: shared[1].showPrices }
        : null;
    },
    lists: () =>
      [...rows].map(([ownerId, { token, round, resetAt }]) => ({
        id: `list-of-${ownerId}`,
        ownerId,
        token,
        round,
        resetAt,
      })),
    deleteAccount: (userId) => void rows.delete(userId),
  };
}
