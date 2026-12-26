/**
 * The cards an import puts out of the deck: those whose seat a card of the
 * list takes.
 *
 * Deck building. An import adds its lines to the deck, but the command zone
 * and the companion have one seat each: the store's setters replace who sits
 * there, and the card replaced goes nowhere else. The player should read it in
 * the preview.
 *
 * @module lib/deck/import-replaced-seats
 */
import type { CommandZoneSlot } from "@/lib/deck/import";
import { pairCommanders } from "@/lib/deck/pairing";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import type { Deck, DeckCard } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** A card of the list on its way to a seat. */
interface SeatedCard {
  readonly slot: CommandZoneSlot;
  readonly card: ScryfallCard;
}

/** The card the list seats in `slot`, as the deck would hold it. */
function seatedIn(
  slot: CommandZoneSlot,
  seated: readonly SeatedCard[]
): DeckCard | null {
  const found = seated.find((seat) => seat.slot === slot);
  return found ? makeDeckCard(found.card) : null;
}

/** Whether another card comes to a seat; the same card in another printing stays. */
function isReplaced(held: DeckCard | null, next: DeckCard | null): boolean {
  return held !== null && next !== null && held.name !== next.name;
}

/**
 * Whether the partner leaves: the new commander cannot pair with it, or the
 * list brings another one the commander can pair with. A partner that cannot
 * pair is refused, and the one there stays (CR 702.124).
 */
function partnerLeaves(
  held: Pick<Deck, CommandZoneSlot>,
  commander: DeckCard | null,
  partner: DeckCard | null
): boolean {
  if (commander && held.partner && !pairCommanders(commander, held.partner)) {
    return true;
  }
  const leader = commander ?? held.commander;
  if (!partner || !isReplaced(held.partner, partner)) return false;
  return leader === null || pairCommanders(leader, partner) !== null;
}

/**
 * Lists the cards the deck loses to the list's commander, partner and
 * companion.
 *
 * @param held - the open deck's seats, before the import
 * @param seated - the cards the import seats
 * @returns the names of the cards that leave: commander, partner, companion
 */
export function seatsReplaced(
  held: Pick<Deck, CommandZoneSlot>,
  seated: readonly SeatedCard[]
): readonly string[] {
  const commander = seatedIn("commander", seated);
  const partner = seatedIn("partner", seated);
  const companion = seatedIn("companion", seated);
  const leaving = [
    isReplaced(held.commander, commander) ? held.commander : null,
    partnerLeaves(held, commander, partner) ? held.partner : null,
    isReplaced(held.companion, companion) ? held.companion : null,
  ];
  return leaving.flatMap((card) => (card ? [card.name] : []));
}
