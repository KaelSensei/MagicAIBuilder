/**
 * The port a player's gift settings are kept behind (I-56 slice 3).
 *
 * Collection context, application, types only. `prisma-gift-settings-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-gift-settings-store.ts` the fake; both pass the contract in
 * `testing/gift-settings-store-contract.ts`. Every write may be sent twice, or by two tabs at once.
 *
 * @module collection/wanted/gifts/gift-settings-store
 */
import type { GiftSettings } from "./gift-settings";

/** The list a link opens. */
export interface SharedWishlist {
  /** Never to leave the server: the page says nothing of whose it is. */
  readonly ownerId: string;
  readonly showPrices: boolean;
}

/** Where the settings are kept. Every call rejects when the store fails. */
export interface GiftSettingsStore {
  /** @returns the player's choices, `GIFT_DEFAULTS` before the first */
  readonly find: (userId: string) => Promise<GiftSettings>;
  /** Turns the link on under `token`. One that is on already keeps its own. */
  readonly open: (userId: string, token: string) => Promise<void>;
  /** Puts `next` in place of `current`. Without `current` any more, changes nothing. */
  readonly replace: (
    userId: string,
    tokens: { readonly current: string; readonly next: string }
  ) => Promise<void>;
  /** Turns the link off and forgets its token. */
  readonly close: (userId: string) => Promise<void>;
  readonly setShowPrices: (
    userId: string,
    showPrices: boolean
  ) => Promise<void>;
  /**
   * Makes every reservation of the list count for nothing from now on. It tells nobody whether there
   * were any, and does the same work either way: it never looks.
   *
   * @param at - the day givers read
   */
  readonly clearReservations: (userId: string, at: Date) => Promise<void>;
  /** @returns the list whose link is on under this token, or null */
  readonly behind: (token: string) => Promise<SharedWishlist | null>;
}
