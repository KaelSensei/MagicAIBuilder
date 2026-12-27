/**
 * The statistics the site shows and what explains each one (I-64 requirement
 * 4.3): a word of the glossary, a method of `/methods`, or a button of its own.
 *
 * Site context, pure. To add a statistic:
 *
 * 1. Name it here with its target, and put a `StatTip` beside the figure.
 * 2. Render it in `src/components/help/stat-coverage.test.tsx`, which does not
 *    compile until you do and fails when the figure shows no info button.
 * 3. Run `npx vitest run src/content/help-tips -u` to write its texts.
 *
 * @module help/stat-registry
 */
import type { HelpSlug } from "./help-paths";

/** What explains a statistic. */
export type StatTarget =
  /** A word of the glossary, and the article that says more, when there is one. */
  | { readonly kind: "term"; readonly id: string; readonly article?: HelpSlug }
  /** A figure of the methods page, by its anchor. */
  | { readonly kind: "method"; readonly id: string }
  /**
   * A button that already explains this figure, by the message that names it.
   * The figure takes no info button: one figure, one explanation.
   */
  | { readonly kind: "button"; readonly message: "deck.bracketAudit.open" };

/** Every statistic the test holds to its explanation. */
export const STAT_REGISTRY = {
  // The audit explains the estimate and the five scores under it.
  "bracket-estimate": { kind: "button", message: "deck.bracketAudit.open" },
  "game-changers": {
    kind: "term",
    id: "game-changer",
    article: "brackets-and-game-changers",
  },
  "two-card-combos": {
    kind: "term",
    id: "two-card-combo",
    article: "brackets-and-game-changers",
  },
  combos: { kind: "term", id: "combo" },
  "mana-curve": { kind: "term", id: "mana-curve" },
  "average-mana-value": { kind: "method", id: "average-mana-value" },
  "color-distribution": { kind: "term", id: "color-distribution" },
  "deck-checks": { kind: "term", id: "deck-checks" },
  "banned-cards": { kind: "term", id: "banned-list" },
  "mana-base": { kind: "method", id: "mana-base" },
  "turn-one": { kind: "method", id: "draw-odds" },
  "deck-price": { kind: "method", id: "deck-price" },
  "cards-owned": { kind: "term", id: "owned", article: "cards-you-own" },
  "cards-missing": { kind: "term", id: "missing", article: "cards-you-own" },
  "keep-advice": { kind: "method", id: "keep-advice" },
} as const satisfies Readonly<Record<string, StatTarget>>;

/** The name of a registered statistic. */
export type StatId = keyof typeof STAT_REGISTRY;

/** A statistic an info button explains: any but those with a button of their own. */
export type TipStatId = {
  [Id in StatId]: (typeof STAT_REGISTRY)[Id] extends { kind: "button" }
    ? never
    : Id;
}[StatId];
