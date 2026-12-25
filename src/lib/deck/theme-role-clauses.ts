/**
 * What each role asks of a card when the player looks for an on-theme card to
 * fill it: the Scryfall terms of the query, and which of them a result meets.
 *
 * Deck analysis, I-102 slice 4 (requirements 4.1 and 4.2). A role is the
 * category the deck stores for a card, until I-76's slot roles replace it
 * (3.1). A role read from Oracle text asks for wordings `categorizeCard` reads
 * too; a category that is a card type asks for that type. The query and the
 * evidence come from the same table, so a result can always say which wording
 * put it there.
 * Not responsible for: the theme's handles, the deck's colours or the order
 * (`theme-alternatives.ts`).
 *
 * @module deck/theme-role-clauses
 */
import { phraseEvidence, typeEvidence } from "./theme-match";
import type { FieldEvidence, ThemeCard } from "./theme-match";
import type { RoleCategory } from "./theme-role";

/** Bump when a wording below changes. */
export const ROLE_CLAUSES_VERSION = 1;

/** A role filled by any of a few Oracle wordings, or by one card type. */
type RoleClause =
  | { readonly kind: "wordings"; readonly anyOf: readonly string[] }
  | { readonly kind: "cardType"; readonly cardType: string };

function wordings(...anyOf: readonly string[]): RoleClause {
  return { kind: "wordings", anyOf };
}

function cardType(type: string): RoleClause {
  return { kind: "cardType", cardType: type };
}

/** The clause of each role, in lower case. */
const ROLE_CLAUSES: Readonly<Record<RoleCategory, RoleClause>> = {
  creature: cardType("creature"),
  instant: cardType("instant"),
  sorcery: cardType("sorcery"),
  artifact: cardType("artifact"),
  enchantment: cardType("enchantment"),
  planeswalker: cardType("planeswalker"),
  land: cardType("land"),
  ramp: wordings(
    "add {",
    "add one mana",
    "search your library for a basic land",
    "search your library for up to two basic land",
    "treasure token"
  ),
  draw: wordings(
    "draw a card",
    "draw two cards",
    "draw three cards",
    "draw x cards",
    "draw cards equal"
  ),
  removal: wordings(
    "destroy target",
    "exile target",
    "damage to target",
    "damage to any target"
  ),
  boardWipe: wordings(
    "destroy all",
    "exile all",
    "damage to each creature",
    "all creatures get -"
  ),
  winCondition: wordings("win the game", "loses the game", "poison counter"),
  protection: wordings(
    "hexproof",
    "shroud",
    "indestructible",
    "counter target"
  ),
};

/** A wording as a Scryfall Oracle term; quoted unless it is a single word. */
function oracleTerm(wording: string): string {
  return /^[a-z]+$/.test(wording) ? `o:${wording}` : `o:"${wording}"`;
}

/**
 * The Scryfall terms that ask for a role.
 *
 * A role read from Oracle text leaves lands out, as the deck does: it files
 * every land under Lands, whatever the land's text says. Without that, every
 * land that taps for mana would come before the first ramp card, at mana
 * value 0 (CR 202.3a).
 *
 * @param category - the category the deck stores for the card to stand in for
 */
export function roleClauseTerm(category: RoleCategory): string {
  const clause = ROLE_CLAUSES[category];
  switch (clause.kind) {
    case "cardType":
      return `t:${clause.cardType}`;
    case "wordings":
      return `(${clause.anyOf.map(oracleTerm).join(" OR ")}) -t:land`;
  }
  const _exhaustive: never = clause;
  return _exhaustive;
}

/**
 * Why a card fills a role: its type line, or the first rules line that holds
 * one of the role's wordings, reminder text left out as Scryfall's `o:` does.
 *
 * @param card - the card's fields
 * @param category - the role
 * @returns the field and the text, or `undefined` when nothing shows it
 */
export function roleEvidence(
  card: ThemeCard,
  category: RoleCategory
): FieldEvidence | undefined {
  const clause = ROLE_CLAUSES[category];
  switch (clause.kind) {
    case "cardType":
      return typeEvidence(card, clause.cardType);
    case "wordings":
      return phraseEvidence(card, clause.anyOf);
  }
  const _exhaustive: never = clause;
  return _exhaustive;
}
