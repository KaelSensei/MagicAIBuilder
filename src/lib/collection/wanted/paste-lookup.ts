/**
 * The cards of a pasted list, looked up as a pasted deck is, and the wishes they make
 * (I-56 requirement 1.6).
 *
 * Collection context, browser side: each player asks Scryfall on their own limit, 75 cards a
 * request, through the deck import's lookup, which also reads the names printed in the player's
 * language. A line that names a printing nobody can find is left out rather than widened to any
 * printing: no wish asks for less than its line says.
 *
 * @module collection/wanted/paste-lookup
 */
import {
  lookUpPastedList,
  type PrintedNamesReading,
} from "@/lib/deck/import-printed-names";
import { printingOfLine } from "@/lib/deck/import-printings";
import { isDigitalOnly } from "@/lib/printing/choose-printing";
import {
  buildScryfallNameIndex,
  normalizeImportedName,
} from "@/lib/scryfall/name-index";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { gatherWishes, type GatheredWish } from "./gather-wishes";
import type {
  LeftOutLine,
  LeftOutReason,
  PastedCard,
  PastedList,
} from "./pasted-list";
import type { PrintingFacts } from "./printing-facts";
import { printingOfCard } from "./printing-of-card";
import { WANTED_DEFAULTS } from "./wanted-item";
import type { NewWantedItem } from "./wanted-item-store";
import type { PastedCardRequest } from "./wanted-paste";

/** A wish, with what Scryfall says of its printing, for the page to name it. */
export type PastedWish = NewWantedItem &
  PastedCardRequest & { readonly facts: PrintingFacts };

/** What a paste would add, and every line that adds nothing, in the order of the text. */
export interface PasteReading {
  readonly wishes: readonly GatheredWish<PastedWish>[];
  readonly leftOut: readonly LeftOutLine[];
}

/** @returns the wishes of a paste as the server takes them */
export const cardsToPaste = ({
  wishes,
}: PasteReading): readonly PastedCardRequest[] =>
  wishes.map(({ wish: { scryfallId, quantity, strictness, finish } }) => ({
    scryfallId,
    quantity,
    strictness,
    finish: finish ?? "any",
  }));

/** A paste as the deck import's lookup takes it: a list with nobody in its command zone. */
interface ListedCards {
  readonly commander: null;
  readonly partner: null;
  readonly companion: null;
  cards: PastedCard[];
}

/** The card a line names, or why it names none a player can want. */
type CardOfLine = (line: PastedCard) => ScryfallCard | LeftOutReason;

function cardFinder({
  lookup,
  sharedNames,
}: PrintedNamesReading<ListedCards>): CardOfLine {
  const byName = buildScryfallNameIndex(lookup.cards);
  return (line) => {
    const inPrinting = printingOfLine(line, lookup.printings);
    if (inPrinting) return inPrinting;
    const key = normalizeImportedName(line.name);
    if (sharedNames.has(key)) return "sharedName";
    const named = byName.get(key);
    if (named === undefined) return "notFound";
    return line.printing ? "noSuchPrinting" : named;
  };
}

/** What a line asks for of its card. */
function wishFor(
  { quantity, printing, finish }: PastedCard,
  card: ScryfallCard
): PastedWish | LeftOutReason {
  if (isDigitalOnly(card)) return "notOnPaper";
  const read = printingOfCard(card, new Date());
  if (!("printing" in read)) return "notFound";
  return {
    ...WANTED_DEFAULTS,
    ...read.printing,
    facts: read.facts,
    quantity,
    strictness: printing ? "exact" : "anyPrinting",
    finish: finish ?? "any",
  };
}

/**
 * Looks a pasted list up. Writes nothing.
 *
 * @param lang - the player's Scryfall language code
 * @throws {CardLookupError} when Scryfall did not answer: nothing is known of any line then
 */
export async function lookUpPaste(
  { cards, leftOut }: PastedList,
  lang: string
): Promise<PasteReading> {
  const listed: ListedCards = {
    commander: null,
    partner: null,
    companion: null,
    cards: [...cards],
  };
  const reading = await lookUpPastedList(listed, lang);
  const cardOf = cardFinder(reading);

  const asked: PastedWish[] = [];
  const unused: LeftOutLine[] = [...leftOut];
  for (const pasted of reading.list.cards) {
    const card = cardOf(pasted);
    const wish = typeof card === "string" ? card : wishFor(pasted, card);
    if (typeof wish === "string") {
      unused.push({ line: pasted.line, text: pasted.text, why: wish });
    } else asked.push(wish);
  }
  return {
    wishes: gatherWishes(asked),
    leftOut: unused.toSorted((a, b) => a.line - b.line),
  };
}
