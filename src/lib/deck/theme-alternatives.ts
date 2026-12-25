/**
 * On-theme alternatives for a role: the Scryfall query that asks for them, and
 * the reading of what comes back.
 *
 * Deck analysis, I-102 slice 4 (requirements 4.1 and 4.2,
 * `docs/product/specs/i102-a-theme-you-can-measure.md`). Pure: the query is
 * text the player reads before it runs, and no card is weighed. Results come
 * by mana value, then by name; there is no popularity order and no model.
 * Scryfall syntax: https://scryfall.com/docs/syntax and
 * https://scryfall.com/docs/regular-expressions; the terms below were run
 * against the live search on 2026-12-25.
 * Not responsible for: sending the query (`hooks/useThemeAlternatives.ts`),
 * the role's wordings (`theme-role-clauses.ts`), the deck's identity clause
 * (`lib/search/deck-identity-scope.ts`), or adding a card.
 *
 * @module deck/theme-alternatives
 */
import {
  deckIdentityScopeClause,
  type DeckIdentityScope,
} from "@/lib/search/deck-identity-scope";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { getFormatConfig } from "./formats";
import { makeDeckCard } from "./store-card-faces";
import {
  matchTheme,
  type DeckTheme,
  type FieldEvidence,
  type ThemeEvidence,
  type ThemeHandle,
} from "./theme-match";
import { roleClauseTerm, roleEvidence } from "./theme-role-clauses";
import type { RoleCategory } from "./theme-role";
import type { Deck } from "./types";

/** The parts of a deck that bound its alternatives: its colours and its format. */
export type AlternativesDeck = Pick<Deck, "commander" | "partner" | "format">;

/** A card that is on theme and fills the role, with what says so. */
export interface ThemeAlternative {
  readonly card: ScryfallCard;
  /** The cost as the front face prints it, `""` for none */
  readonly manaCost: string;
  readonly manaValue: number;
  /** Every handle the card meets */
  readonly handles: readonly ThemeEvidence[];
  readonly role: FieldEvidence;
}

/** Characters with a meaning in a Scryfall `/…/` term, escaped to match literally. */
const REGEXP_SYNTAX = /[.*+?^${}()|[\]\\/]/g;

function literal(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(REGEXP_SYNTAX, String.raw`\$&`);
}

/**
 * A pattern for a whole word. `\b` only holds beside a letter or a digit, so a
 * value such as "+1/+1" gets none before its "+".
 */
function wholeWord(value: string): string {
  const word = literal(value);
  const start = /^[\p{L}\p{N}]/u.test(value.trim()) ? String.raw`\b` : "";
  const end = /[\p{L}\p{N}]$/u.test(value.trim()) ? String.raw`\b` : "";
  return `/${start}${word}${end}/`;
}

/**
 * A type the player typed, as a `t:` term. Anything but letters is quoted, and
 * a quote is dropped, since the syntax has no escape for one: what the player
 * types can then never close the term.
 */
function typeTerm(value: string): string {
  const bare = value.replaceAll('"', "").trim().toLowerCase();
  return /^\p{L}+$/u.test(bare) ? `t:${bare}` : `t:"${bare}"`;
}

/**
 * A handle as a Scryfall term. Scryfall may still answer a little more than
 * the handle means, since `t:` also finds a part of a type; `themeAlternatives`
 * keeps what the handle's own matcher keeps.
 */
function handleTerm(handle: ThemeHandle): string {
  switch (handle.kind) {
    // CR 702.73a: a changeling is every creature type, and `t:` reads the type line only.
    case "creatureType":
      return `(${typeTerm(handle.value)} OR keyword:changeling)`;
    case "cardType":
      return typeTerm(handle.value);
    case "nameWord":
      return `name:${wholeWord(handle.value)}`;
    case "textWord":
      return `o:${wholeWord(handle.value)}`;
    case "firstLetter":
      return `name:/^${handle.ignoreLeadingThe ? "(the )?" : ""}${literal(handle.value)}/`;
  }
  const _exhaustive: never = handle;
  return _exhaustive;
}

function themeTerm({ handles, match }: DeckTheme): string {
  const terms = handles.map(handleTerm);
  if (match === "all" || terms.length === 1) return terms.join(" ");
  return `(${terms.join(" OR ")})`;
}

/** The deck's identity as the builder's name search reads it, rulebreakers included. */
function identityScopeOf(deck: AlternativesDeck): DeckIdentityScope {
  const commandZone = [deck.commander, deck.partner].filter(
    (card) => card !== null
  );
  return {
    format: deck.format,
    enforceColorIdentity: deck.commander !== null,
    colorIdentity: commandZone.flatMap((card) => card.colorIdentity),
    commandZoneNames: commandZone.map((card) => card.name),
  };
}

/**
 * The Scryfall query for the cards that are on theme, fill the role, fit the
 * deck's colour identity (CR 903.5c, widened under a rulebreaker commander by
 * CR 903.5e) and are legal in its format, cheapest first.
 *
 * `order:cmc` is Scryfall's display keyword: it changes no card found, and it
 * makes the first page the cheapest cards instead of the most played ones.
 *
 * @param theme - the player's theme
 * @param category - the role, as the deck stores it for the off-theme card
 * @param deck - the deck the card would join
 */
export function alternativesQuery(
  theme: DeckTheme,
  category: RoleCategory,
  deck: AlternativesDeck
): string {
  return [
    themeTerm(theme),
    roleClauseTerm(category),
    deckIdentityScopeClause(identityScopeOf(deck)),
    `legal:${getFormatConfig(deck.format).scryfallLegality}`,
    "order:cmc",
  ]
    .filter((term) => term !== "")
    .join(" ");
}

/** By mana value, then by name in code-unit order, which no runtime locale changes. */
function byManaValueThenName(a: ThemeAlternative, b: ThemeAlternative): number {
  if (a.manaValue !== b.manaValue) return a.manaValue - b.manaValue;
  if (a.card.name === b.card.name) return 0;
  return a.card.name < b.card.name ? -1 : 1;
}

/**
 * The alternatives among the cards Scryfall answered: those the theme's own
 * matcher finds on theme and whose text or type shows the role, so the list
 * never holds an off-theme card or one it cannot explain.
 *
 * @param cards - the cards of the pages read so far
 * @param theme - the theme the query asked for
 * @param category - the role the query asked for
 * @returns the alternatives by mana value, then by name
 */
export function themeAlternatives(
  cards: readonly ScryfallCard[],
  theme: DeckTheme,
  category: RoleCategory
): readonly ThemeAlternative[] {
  return cards
    .flatMap((card): readonly ThemeAlternative[] => {
      const read = makeDeckCard(card);
      const { onTheme, evidence } = matchTheme(read, theme);
      const role = roleEvidence(read, category);
      if (!onTheme || role === undefined) return [];
      return [
        {
          card,
          manaCost: read.manaCost,
          manaValue: read.cmc,
          handles: evidence,
          role,
        },
      ];
    })
    .sort(byManaValueThenName);
}
