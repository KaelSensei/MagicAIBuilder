/**
 * What the builder reads of a whole build: how many cards it has, and which cards to search for it.
 *
 * Deck building, pure.
 *
 * @module deck/builds/build-totals
 */
import type { CommandSlot } from "@/lib/deck/bulk-edit-command-zone";
import { getFormatConfig, isDeckFormat } from "@/lib/deck/formats";
import type { DeckZone } from "@/lib/deck/types";
import { deckIdentityScopeClause } from "@/lib/search/deck-identity-scope";
import type { QuickAddScope } from "@/lib/search/quick-add-query";
import type { BuildView } from "./build-view";

/** A build's zones, in the order its editor shows them. */
export const BUILD_ZONES = [
  "main",
  "sideboard",
  "maybeboard",
] as const satisfies readonly DeckZone[];

/** The companion stays outside the deck (CR 702.139a). */
const isInDeck = ({ slot }: { readonly slot: CommandSlot }): boolean =>
  slot !== "companion";

/** The cards the deck's size counts: the main deck and the commanders (CR 903.5a). */
export const cardsInDeck = ({ slots, lines }: BuildView): number =>
  slots.filter((held) => isInDeck(held) && held.name !== null).length +
  lines.reduce(
    (total, { card: { zone, quantity } }) =>
      zone === "main" ? total + quantity : total,
    0
  );

/**
 * What quick add searches for a build: the deck's format, in the colours of the build's own
 * commanders (CR 903.5c), which may not be the main build's.
 */
export function buildSearchScope(
  format: string,
  { slots }: BuildView
): QuickAddScope {
  const known = isDeckFormat(format) ? format : "commander";
  const leading = slots.filter(isInDeck);
  return {
    legality: getFormatConfig(known).scryfallLegality,
    identityClause: deckIdentityScopeClause({
      format: known,
      // Without its card, the colours are unknown: an empty identity would hide the right cards.
      enforceColorIdentity:
        leading.some(({ name }) => name !== null) &&
        leading.every(({ name, card }) => name === null || card !== null),
      colorIdentity: leading.flatMap(({ card }) => card?.colorIdentity ?? []),
      commandZoneNames: leading.flatMap(({ name }) => name ?? []),
    }),
  };
}
