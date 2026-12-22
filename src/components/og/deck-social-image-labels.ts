/**
 * The words the deck image prints around a deck's stored data.
 *
 * Apart from the markup because `next/og` lays the image out from plain
 * strings, and apart from the route so the wording is tested without a PNG.
 * A fact the deck does not have is left out; no line says it is missing.
 *
 * @module components/og/deck-social-image-labels
 */
import type { useTranslations } from "next-intl";
import type { DeckImage } from "@/lib/deck/social-image";

/** Localised text the deck image prints around the stored data. */
export interface DeckSocialImageLabels {
  /** "by {author}", or null when the deck has no author. */
  readonly byAuthor: string | null;
  /** The short facts of one line: the card count, then the target bracket if any. */
  readonly facts: readonly string[];
  /** "Forked from {name} by {author}", or null without a public original. */
  readonly forkedFrom: string | null;
}

/** The translator for `deck.socialImage`. */
type Translate = ReturnType<typeof useTranslations<"deck.socialImage">>;

/** The fork's credit, without "by" when the original has no author to name. */
function forkCredit(
  source: DeckImage["forkedFrom"],
  t: Translate
): string | null {
  if (source === null) return null;
  const { name, author } = source;
  return author === null
    ? t("forkedFrom", { name })
    : t("forkedFromBy", { name, author });
}

/**
 * Words a public deck's image.
 *
 * @param deck - stored data of a public deck, from `loadPublicDeckImage`
 * @param t - the translator for `deck.socialImage`
 * @returns the localised lines
 */
export function deckSocialImageLabels(
  deck: DeckImage,
  t: Translate
): DeckSocialImageLabels {
  const { author, cardCount, targetBracket } = deck;
  return {
    byAuthor: author === null ? null : t("byAuthor", { author }),
    facts: [
      t("cardCount", { count: cardCount }),
      ...(targetBracket === null
        ? []
        : [t("targetBracket", { bracket: targetBracket })]),
    ],
    forkedFrom: forkCredit(deck.forkedFrom, t),
  };
}
