/**
 * The pages of a card on Scryfall and on EDHREC, from what a deck row keeps.
 *
 * Card catalog, pure: no request is made to build a link.
 *
 * @module scryfall/card-links
 */
import { isScryfallId } from "./scryfall-id";

/**
 * The Scryfall page of a printing. Scryfall answers `/card/<id>` with a
 * permanent redirect to the printing's page (`/card/<set>/<number>/<slug>`).
 * Checked on 2026-11-20:
 * `https://scryfall.com/card/fc817e07-c1f3-469f-9cf7-0945dea7400f` → 301
 * `https://scryfall.com/card/trc/499/sol-ring`.
 *
 * @param scryfallId - the printing's id, as a deck row stores it
 * @returns the page's address, or null when the id is missing or not one
 */
export function scryfallPrintingUrl(
  scryfallId: string | null | undefined
): string | null {
  if (!scryfallId || !isScryfallId(scryfallId)) return null;
  return `https://scryfall.com/card/${scryfallId.toLowerCase()}`;
}

/**
 * The EDHREC page of a card, through the address Scryfall gives for it
 * (`related_uris.edhrec`), so that EDHREC makes the slug: on 2026-12-25 it sent
 * `Sol Ring` to `/cards/sol-ring`, `Esika, God of the Tree` to
 * `/commanders/esika-god-of-the-tree`, `Esika, God of the Tree // The Prismatic
 * Bridge` to `/cards/esika-god-of-the-tree` and `Fire // Ice` to
 * `/cards/fire-ice`.
 *
 * @param name - the card's English name, both halves included
 */
export function edhrecCardUrl(name: string): string {
  return `https://edhrec.com/route/?cc=${encodeURIComponent(name)}`;
}
