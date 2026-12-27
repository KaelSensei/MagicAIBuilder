/**
 * Who may save a deck as a bookmark: the one place the rule is written.
 *
 * Community context, deck actions. Pure: no database, no session. The
 * saved-deck use cases (`saved-deck-use-cases.ts`) read the deck's facts
 * through a port and ask this module. The facts are the visibility facts of COM-11
 * (`@/lib/community/deck-visibility-policy`), so a reader that serves
 * `canViewDeck` also serves these rules.
 *
 * The rule is the one the save route applied before this module existed
 * (#1363, #1490), not a redesign. Changing one is a product
 * decision and a `fix/` PR with a Red test, never a side effect of a refactor.
 *
 * Not responsible for: reports (`reports/report-rules.ts`), votes and ratings
 * (COM-12, `deck-interaction-policy.ts`), comments (COM-13), follows (`@/lib/social/follow-rules`).
 *
 * @module community/deck-action-rules
 */
import type { DeckVisibilityFacts } from "@/lib/community/deck-visibility-policy";

/**
 * The facts the save rule reads. A subset of
 * {@link DeckVisibilityFacts}: the sharing setting plays no part, because a
 * share link grants no action and the save route is reached by deck id only.
 */
export type DeckActionFacts = Pick<DeckVisibilityFacts, "ownerId" | "isPublic">;

/**
 * The outcome of {@link canSaveDeck}.
 *
 * - `allowed`: the actor may act.
 * - `hidden`: the deck is not public. Callers answer 404, as they do for a
 *   deck that does not exist, so nobody can tell a private deck from a
 *   missing one. The owner's own private deck is refused the same way: these
 *   are rules about acting on a public deck, not about viewing one.
 */
export type DeckActionDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: "hidden" };

const ALLOWED: DeckActionDecision = { allowed: true };
const HIDDEN: DeckActionDecision = { allowed: false, reason: "hidden" };

/**
 * Decides whether a signed-in user may save `deck` as a private bookmark.
 *
 * The one rule, as the save route applies it today: public only. A deck that
 * is not public is `hidden`, for the owner too. Nothing stops an owner from
 * bookmarking their own public deck; see the COM-14 follow-up before adding
 * that rule, which would be a behaviour change.
 *
 * @param deck - the deck's facts, read by the repository
 */
export function canSaveDeck(deck: DeckActionFacts): DeckActionDecision {
  return deck.isPublic ? ALLOWED : HIDDEN;
}
