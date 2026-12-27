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
export type PreferredFrame = "default" | "classic" | "borderless" | "fullArt";

/**
 * What the rule puts first.
 *
 * - `oldest`: the original printing.
 * - `cheapest`: in US dollars until I-32 slice 3 records the player's market
 *   (requirement 1.3).
 * - `bling`: atypical treatments first (requirement 1.4).
 */
export type PrintingOrder =
  | { readonly kind: "newest" | "oldest" | "cheapest" | "bling" }
  | { readonly kind: "frame"; readonly frame: PreferredFrame };

/** A group of printings a rule can leave out, unless nothing else is printed (requirement 2.3). */
export type PrintingExclusion =
  "universesBeyond" | "secretLair" | "theList" | "promo";

/** A player's printing rule. */
export interface PrintingRule {
  readonly order: PrintingOrder;
  readonly exclusions: ReadonlySet<PrintingExclusion>;
  /** Whether a printing the player owns goes before the rule's own result. */
  readonly ownedFirst: boolean;
}
