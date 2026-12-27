/**
 * A player's printing rule: which printing of a card they want when nobody has
 * named one (I-57 requirement 1.1).
 *
 * Deck building, pure. Read by the chooser (`choose-printing.ts`), which ranks
 * printings the app holds, and by the compiler (`rule-query.ts`), which asks
 * Scryfall for them.
 *
 * @module printing/printing-rule
 */

/**
 * The frame a player prefers. `default` is the ordinary frame of its time,
 * `classic` the frames of 1993 and 1997.
 */
export const PREFERRED_FRAMES = [
  "default",
  "classic",
  "borderless",
  "fullArt",
] as const;

/** One of {@link PREFERRED_FRAMES}. */
export type PreferredFrame = (typeof PREFERRED_FRAMES)[number];

/** The orders that need no frame. {@link PrintingOrder} says what each puts first. */
export const PLAIN_ORDERS = ["newest", "oldest", "cheapest", "bling"] as const;

/**
 * What the rule puts first.
 *
 * - `oldest`: the original printing.
 * - `cheapest`: in US dollars until I-32 slice 3 records the player's market
 *   (requirement 1.3).
 * - `bling`: atypical treatments first (requirement 1.4).
 */
export type PrintingOrder =
  | { readonly kind: (typeof PLAIN_ORDERS)[number] }
  | { readonly kind: "frame"; readonly frame: PreferredFrame };

/** The groups of printings a rule can leave out, unless nothing else is printed (requirement 2.3). */
export const PRINTING_EXCLUSIONS = [
  "universesBeyond",
  "secretLair",
  "theList",
  "promo",
] as const;

/** One of {@link PRINTING_EXCLUSIONS}. */
export type PrintingExclusion = (typeof PRINTING_EXCLUSIONS)[number];

/** A player's printing rule. */
export interface PrintingRule {
  readonly order: PrintingOrder;
  readonly exclusions: ReadonlySet<PrintingExclusion>;
  /** Whether a printing the player owns goes before the rule's own result. */
  readonly ownedFirst: boolean;
}

/**
 * What the settings form shows a player who has saved no rule: the newest
 * ordinary printing, a copy they own first, as I-57 recommends in its open
 * questions 1 and 4. No deck follows it: the owner decided on 2026-12-27 (D-46)
 * that such a player keeps today's printings. These pre-filled values are not
 * part of that decision, and this constant is the one place to change them.
 */
export const DEFAULT_PRINTING_RULE: PrintingRule = {
  order: { kind: "newest" },
  exclusions: new Set(PRINTING_EXCLUSIONS),
  ownedFirst: true,
};
