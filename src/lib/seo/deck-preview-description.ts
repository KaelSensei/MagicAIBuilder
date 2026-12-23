/**
 * What a deck link says about the deck when it is pasted in a chat (I-46
 * requirement 2.3): its commanders, its card count and, in a format
 * with brackets, its target bracket.
 *
 * Built from the deck `generateMetadata` already read, with no other read.
 * The rest of 2.3 is not here yet: legality needs Scryfall card data the read
 * does not hold (`judgeDeckLegality`), the estimate needs the scored deck
 * (I-28 slice 7), and "Art: {artist}" applies only to an art-crop image, which
 * the deck preview does not use (`/og/deck/[id]`).
 *
 * @module seo/deck-preview-description
 */
import {
  commandSlotOf,
  type CommandSlotFlags,
} from "@/lib/deck/bulk-edit-command-zone";
import {
  bracketMessageValue,
  type TargetBracketColumns,
} from "@/lib/deck/printed-target-bracket";
import { publicDeckCardCount } from "@/lib/deck/public-deck-card-count";
import { fitDescription } from "./social-preview";

/** A stored row of the deck, as the deck page reads it. */
export interface DeckPreviewCard extends CommandSlotFlags {
  readonly name: string;
  readonly quantity: number;
  /** "main", "sideboard" or "maybeboard": only the main deck is counted. */
  readonly zone: string;
}

/**
 * The deck fields the description reads. The bracket is the deck's target, not
 * proof the owner declared one (`printed-target-bracket`): the copy says "Target".
 */
export interface DeckPreviewDeck extends TargetBracketColumns {
  readonly cards: readonly DeckPreviewCard[];
}

/**
 * The deck page's translator for `metadata.deck`, as `metadataTranslations`
 * returns it.
 */
export type DeckPreviewTranslate = (
  key: string,
  values?: Readonly<Record<string, string | number>>
) => string;

/** The name in one command-zone slot, if a row fills it. */
function nameInSlot(
  cards: readonly DeckPreviewCard[],
  slot: "commander" | "partner"
): string | undefined {
  return cards.find((card) => commandSlotOf(card) === slot)?.name;
}

/**
 * The commanders' part: the commander, then its partner. CR 702.124a: a
 * partner is a second commander, so the pair is named together.
 */
function commandersPart(
  cards: readonly DeckPreviewCard[],
  t: DeckPreviewTranslate
): string {
  const commander = nameInSlot(cards, "commander");
  const partner = nameInSlot(cards, "partner");
  if (commander !== undefined && partner !== undefined) {
    return t("socialDescription.partners", {
      first: commander,
      second: partner,
    });
  }
  const only = commander ?? partner;
  return only === undefined
    ? t("socialDescription.noCommander")
    : t("socialDescription.commander", { name: only });
}

/**
 * The deck's link-preview description, in the translator's language.
 *
 * @param deck - the deck as the page read it for this viewer
 * @param t - the page's translator for `metadata.deck`
 * @returns the description within the 350-byte budget, the commanders cut
 *   first so the card count and the bracket stay whole (I-46 requirement 2.2)
 */
export function deckPreviewDescription(
  deck: DeckPreviewDeck,
  t: DeckPreviewTranslate
): string {
  const cardCount = publicDeckCardCount(deck.cards);
  return fitDescription({
    lead: commandersPart(deck.cards, t),
    phrase: (commanders) =>
      t("socialDescription.summary", {
        commanders,
        cardCount,
        bracket: bracketMessageValue(deck),
      }),
  });
}
