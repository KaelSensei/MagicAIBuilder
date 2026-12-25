/**
 * The signals the comparison page shows of one precon (I-106 slice 2): its
 * colour identity and the bracket floors its sealed list trips.
 *
 * Deck analysis, pure: no network, no clock. The floors are I-77's own rows
 * (`explainBracket`), never recomputed here. A list with a card that could not
 * be read gets no floor at all: the missing card may be the one that sets it.
 *
 * @module precon/line-signals
 */
import { explainBracket } from "@/lib/deck/explain-bracket";
import type {
  IdentityColour,
  PreconSignals,
} from "@/lib/deck/precon-comparison";
import { computeDeckStats } from "@/lib/deck/stats";
import { createEmptyDeck, makeDeckCard } from "@/lib/deck/store-factories";
import type { Deck, DeckCard } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { Combo } from "@/modules/combos";
import type { PreconCardLine, PreconVersion } from "./catalogue";

/** What was read of a sealed list. */
export interface ReadList {
  /** The cards by printing id. A printing that could not be read is absent. */
  readonly cards: ReadonlyMap<string, ScryfallCard>;
  /** The list's combos, or `null` when they were not looked up or the lookup failed. */
  readonly combos: readonly Combo[] | null;
  /** The day of the read, `YYYY-MM-DD`. */
  readonly readOn: string;
}

/** The colours in the order a card's identity is written. */
const COLOUR_ORDER: readonly IdentityColour[] = ["W", "U", "B", "R", "G"];

/**
 * @param precon - the catalogue version the signals describe
 * @param read - its cards and combos
 * @returns the signals; one whose cards could not be read is `"unavailable"`
 */
export function lineSignalsOf(
  precon: PreconVersion,
  read: ReadList
): PreconSignals {
  return {
    listVersion: precon.version,
    colourIdentity: colourIdentityOf(precon, read),
    bracketFloors: bracketFloorsOf(precon, read),
  };
}

/** CR 903.4: the commanders' colour identities, together, bound the deck. */
function colourIdentityOf(
  precon: PreconVersion,
  read: ReadList
): PreconSignals["colourIdentity"] {
  const commanders = cardsOf(
    precon.cards.filter((line) => line.zone === "commander"),
    read
  );
  if (commanders === null || commanders.length === 0) return "unavailable";
  const present = new Set(commanders.flatMap((card) => card.colorIdentity));
  return {
    value: COLOUR_ORDER.filter((colour) => present.has(colour)),
    asOf: read.readOn,
  };
}

function bracketFloorsOf(
  precon: PreconVersion,
  read: ReadList
): PreconSignals["bracketFloors"] {
  const cards = cardsOf(precon.cards, read);
  if (cards === null) return "unavailable";
  const deck = deckOf(precon, cards);
  const assessment = explainBracket({
    deck,
    stats: computeDeckStats(deck),
    comboData:
      read.combos === null
        ? { kind: "unavailable" }
        : { kind: "found", combos: read.combos, fetchedAt: null },
  });
  if (assessment === null) return "unavailable";
  return {
    floor: assessment.floor,
    rows: assessment.floors,
    asOf: read.readOn,
  };
}

/** The deck cards of some lines, or `null` when one of them could not be read. */
function cardsOf(
  lines: readonly PreconCardLine[],
  read: ReadList
): readonly DeckCard[] | null {
  const cards: DeckCard[] = [];
  for (const line of lines) {
    const card = read.cards.get(line.scryfallId);
    if (card === undefined) return null;
    const made = makeDeckCard(card);
    cards.push({
      ...made,
      quantity: line.quantity,
      category: line.zone === "commander" ? "commander" : made.category,
    });
  }
  return cards;
}

/** The sealed list as a deck: one or two commanders (CR 903.3, CR 702.124a), then the main deck. */
function deckOf(precon: PreconVersion, cards: readonly DeckCard[]): Deck {
  const [commander = null, partner = null] = cards.filter(
    (card) => card.category === "commander"
  );
  return {
    ...createEmptyDeck(precon.id, precon.name),
    commander,
    partner,
    cards: cards.filter((card) => card.category !== "commander"),
  };
}
