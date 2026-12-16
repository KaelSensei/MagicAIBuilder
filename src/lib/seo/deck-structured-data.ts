/**
 * The structured data (JSON-LD) of a public deck page (I-92).
 *
 * Built only from strings the page already shows: the deck's name, its
 * commander and partner, and the stored update date (#1663). No FAQ, no
 * generated description and no rating: Google's spam policy on scaled pages,
 * cited under I-34, is the risk this initiative avoids. The owner's view emits
 * nothing, since it may be a private deck and is not the public projection.
 *
 * @module lib/seo/deck-structured-data
 */

import {
  commandSlotOf,
  type CommandSlotFlags,
} from "@/lib/deck/bulk-edit-command-zone";

/** The fields of a deck page this module reads: what the public view shows. */
export interface StructuredDeck {
  /** True on the owner's view, which may be private: it emits nothing. */
  readonly isOwner: boolean;
  /** The deck's name, the page's heading. */
  readonly name: string;
  /** The stored update instant as an ISO string, shown by `DeckDatesLine`. */
  readonly updatedAt: string;
  /** The deck's rows; only the commander and partner names are read. */
  readonly cards: readonly (CommandSlotFlags & { readonly name: string })[];
}

/** The page's own commander line: the commander, then its partner. */
const NAMED_SLOTS = ["commander", "partner"] as const;

/** The commander and partner names, in the order the page prints them. */
function commanderNames(cards: StructuredDeck["cards"]): readonly string[] {
  return NAMED_SLOTS.flatMap((slot) => {
    const row = cards.find((card) => commandSlotOf(card) === slot);
    return row ? [row.name] : [];
  });
}

/** The stored instant when it is a readable date, as the page's line requires. */
function readableInstant(value: string): string | null {
  return Number.isNaN(new Date(value).getTime()) ? null : value;
}

/**
 * The schema.org `CreativeWork` of a public deck page.
 *
 * Every string is one the page shows; a missing commander or an unreadable
 * update date drops its field instead of being guessed (I-92 scope).
 *
 * @param deck - the deck as the page received it
 * @param url - the page's canonical absolute URL
 * @returns the JSON-LD object, or null for the owner's view
 */
export function publicDeckStructuredData(
  deck: StructuredDeck,
  url: string
): Readonly<Record<string, unknown>> | null {
  if (deck.isOwner) return null;

  const commanders = commanderNames(deck.cards);
  const dateModified = readableInstant(deck.updatedAt);

  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: deck.name,
    url,
    ...(dateModified === null ? {} : { dateModified }),
    ...(commanders.length === 0
      ? {}
      : { about: commanders.map((name) => ({ "@type": "Thing", name })) }),
  };
}
