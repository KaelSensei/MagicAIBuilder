/**
 * Whom a player lets see their wanted list as a gift page, and what they tell them (I-56 requirement
 * 3.1).
 *
 * Collection context, domain: pure. Friends, the public profile, the username, reservations and the
 * gift date are not built; each brings its own word or field.
 *
 * @module collection/wanted/gifts/gift-settings
 */

/** Who sees the gift page: its owner alone, or anyone who holds the link. */
export const GIFT_AUDIENCES = ["private", "link"] as const;
export type GiftAudience = (typeof GIFT_AUDIENCES)[number];

/** A player's choices. */
export interface GiftSettings {
  /** The token of the link while it is on, null while the list is private. */
  readonly token: string | null;
  /** Whether the page gives an estimate of the prices. */
  readonly showPrices: boolean;
}

/** What holds for a player who chose nothing. */
export const GIFT_DEFAULTS: GiftSettings = { token: null, showPrices: true };
