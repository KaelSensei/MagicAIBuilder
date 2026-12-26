/**
 * Loads one precon with its cards, for its own page (I-17 slice 2).
 *
 * Use case. The catalogue and the card reader are ports; `precon-deck-read.ts`
 * wires the real ones. The whole list is asked in one read.
 *
 * @module precon/precon-deck
 */
import { latestVersionsOf } from "@/lib/deck/precon-comparison";
import { makeDeckCard } from "@/lib/deck/store-factories";
import type { DeckCard } from "@/lib/deck/types";
import type { PlatformCardReader } from "@/lib/scryfall/card-platform-lookup";
import type { ScryfallCard } from "@/lib/scryfall/types";
import {
  summaryOf,
  type Catalogue,
  type PreconCardLine,
  type PreconSummary,
  type PreconVersion,
} from "./catalogue";
import {
  faceCommanderOf,
  readPreconCards,
  setNameOf,
  type FaceCommander,
} from "./precon-cards";

/** One card of the list, with what a reader's page shows of it: no price, and no rules text. */
export interface PreconDeckRow extends Readonly<
  Pick<
    DeckCard,
    | "name"
    | "category"
    | "zone"
    | "quantity"
    | "manaCost"
    | "imageUri"
    | "colorIdentity"
    | "isGameChanger"
  >
> {
  /** The printing the box holds. */
  readonly id: string;
  readonly isCommander: boolean;
  readonly isPartner: boolean;
}

/** One precon as its page shows it. Plain data: it crosses to the browser. */
export interface PreconDeck {
  readonly summary: PreconSummary;
  /** The set's name as Scryfall writes it, or `null` when no card of the set was read. */
  readonly setName: string | null;
  readonly commander: FaceCommander;
  /** The sealed list by printing, what a copy is opened from. */
  readonly list: readonly PreconCardLine[];
  /** The cards that could be read, in the list's order. */
  readonly rows: readonly PreconDeckRow[];
  /** The copies whose card could not be read, so `rows` lacks them; 0 when it is whole. */
  readonly unreadCount: number;
  /** Whether the line has another deck to compare it with (I-106 3.1). */
  readonly hasSiblings: boolean;
}

/** Loads a precon by its id; `null` when the catalogue holds none. */
export type LoadPreconDeck = (id: string) => Promise<PreconDeck | null>;

/**
 * @param catalogue - the stored versions
 * @param id - a precon's id
 * @returns its latest version (I-17 1.3), or `null`
 */
export function latestPrecon(
  catalogue: Catalogue,
  id: string
): PreconVersion | null {
  const stored = catalogue.find((version) => version.id === id);
  if (stored === undefined) return null;
  return (
    latestVersionsOf(catalogue, stored.setCode).find(
      (version) => version.id === id
    ) ?? null
  );
}

/**
 * @param catalogue - the stored versions
 * @param reader - reads the cards of the printings
 * @returns the loader. A card that cannot be read never fails the deck: it is
 *   counted in `unreadCount`
 */
export function makeLoadPreconDeck(
  catalogue: Catalogue,
  reader: PlatformCardReader
): LoadPreconDeck {
  return async (id) => {
    const precon = latestPrecon(catalogue, id);
    if (precon === null) return null;

    const cards = await readPreconCards(reader, [precon]);
    const rows: PreconDeckRow[] = [];
    let unreadCount = 0;
    for (const line of precon.cards) {
      const card = cards.get(line.scryfallId);
      if (card === undefined) unreadCount += line.quantity;
      else rows.push(rowOf(line, card));
    }
    return {
      summary: summaryOf(precon),
      setName: setNameOf(precon.setCode, cards),
      commander: faceCommanderOf(precon, cards),
      list: precon.cards,
      rows,
      unreadCount,
      hasSiblings: latestVersionsOf(catalogue, precon.setCode).length > 1,
    };
  };
}

/** The card as the builder would hold it, so the page groups it as a deck page does. */
function rowOf(line: PreconCardLine, card: ScryfallCard): PreconDeckRow {
  const held = makeDeckCard(card);
  const isCommander = line.zone === "commander";
  return {
    id: line.scryfallId,
    name: held.name,
    category: isCommander ? "commander" : held.category,
    zone: held.zone,
    quantity: line.quantity,
    manaCost: held.manaCost,
    imageUri: held.imageUri,
    colorIdentity: held.colorIdentity,
    isGameChanger: held.isGameChanger,
    isCommander,
    isPartner: false,
  };
}
