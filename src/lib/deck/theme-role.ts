/**
 * Which stored categories name a role a card fills in the deck, so an on-theme
 * card can stand in for it.
 *
 * Deck analysis, I-102 slice 4. Apart from the role's wordings
 * (`theme-role-clauses.ts`) because the Theme panel asks this for every
 * off-theme card, before the player asks for alternatives, and the wordings
 * arrive with the alternatives.
 *
 * @module deck/theme-role
 */
import type { CardCategory } from "./types";

/** The categories that name no role. */
type NoRole = "commander" | "companion" | "other";

/** A category that names a role: a job, such as ramp, or a card type. */
export type RoleCategory = Exclude<CardCategory, NoRole>;

/**
 * Whether a category names a role. A commander is chosen, not replaced from a
 * list; a companion is outside the deck; "other" says nothing of what the card
 * does.
 *
 * @param category - the category the deck stores for a card
 */
export function isRoleCategory(
  category: CardCategory
): category is RoleCategory {
  return (
    category !== "commander" && category !== "companion" && category !== "other"
  );
}
