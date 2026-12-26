"use client";
/**
 * The cards offered for the lines of a pasted decklist Scryfall did not find, and the ones the
 * player took (I-10, "Did you mean X?").
 *
 * Deck building (client). It asks for one name after another, so that a dozen misspelt lines never
 * stand in the Scryfall queue before the import's own requests, and gives up as soon as `asking`
 * ends or the preview changes. The list and its lookup come back corrected
 * (`lib/deck/import-corrections.ts`): the dialog previews and imports those.
 *
 * @module components/deck/use-import-corrections
 */
import { useEffect, useState } from "react";
import { forEachSequential } from "@/lib/async/sequential";
import {
  correctList,
  correctLookup,
  printingUsedInstead,
  unfoundLines,
  type LineId,
  type PreviewedList,
  type UnfoundLine,
} from "@/lib/deck/import-corrections";
import type { DecklistLookup } from "@/lib/deck/import-lookup";
import type { PrintingRef } from "@/lib/deck/exports/printing";
import { findCloseCard } from "@/lib/scryfall/close-name";
import { logScryfallLookupFailure } from "@/lib/scryfall/log-lookup-failure";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { frontOfReversible } from "@/lib/scryfall/reversible";
import type { ScryfallCard } from "@/lib/scryfall/types";

/**
 * How many lines get an offer at most. Scryfall takes two name lookups a second
 * (`ENDPOINT_SPACING_MS`) and a line needs one or two, so a dozen is about six to twelve seconds;
 * a list with more misspelt lines than that is better corrected in the text.
 */
const MAX_LINES_ASKED = 12;

/** A previewed decklist, and what Scryfall answered for it. */
export interface ImportPreviewState<List extends PreviewedList> {
  readonly list: List;
  readonly lookup: DecklistLookup;
  /**
   * The cards that share a name, by `normalizeImportedName`: a line with that name is offered each
   * of them, and Scryfall is not asked again.
   */
  readonly sharedNames?: ReadonlyMap<string, readonly ScryfallCard[]>;
}

/** A card offered for one line of the list. */
export interface CardOffer {
  readonly line: UnfoundLine;
  readonly card: ScryfallCard;
  /** The player took the card: the import adds it for this line. */
  readonly taken: boolean;
  /** The printing used when the one the line names is not the card's; absent otherwise. */
  readonly printingUsed: PrintingRef | undefined;
}

/** What {@link useImportCorrections} returns. */
export interface ImportCorrections<List extends PreviewedList> {
  readonly offers: readonly CardOffer[];
  /** Every name has its answer, or the asking stopped at a failure. */
  readonly answered: boolean;
  /** The preview with the taken cards in their lines; null when there is no preview. */
  readonly corrected: ImportPreviewState<List> | null;
  /** Takes a card offered for a line, in place of another one, or gives the line back. */
  readonly toggle: (id: LineId, card: ScryfallCard) => void;
}

/** What is known of the offers of one lookup; another lookup starts from nothing. */
interface OfferState {
  readonly of: DecklistLookup | null;
  readonly cardByName: ReadonlyMap<string, ScryfallCard>;
  readonly answered: boolean;
  readonly taken: ReadonlyMap<LineId, ScryfallCard>;
}

const NO_OFFERS: Omit<OfferState, "of"> = {
  cardByName: new Map(),
  answered: false,
  taken: new Map(),
};

/** The state update that changes what is known of the offers of one lookup, whatever stood before. */
function offersOf(
  of: DecklistLookup | null,
  change: (known: Omit<OfferState, "of">) => Partial<Omit<OfferState, "of">>
): (current: OfferState) => OfferState {
  return (current) => {
    const known = current.of === of ? current : { of, ...NO_OFFERS };
    return { ...known, ...change(known) };
  };
}

/** The cards that share a line's name; undefined when Scryfall is to be asked for a close one. */
function cardsSharing(
  { name }: UnfoundLine,
  { sharedNames }: ImportPreviewState<PreviewedList>
): readonly ScryfallCard[] | undefined {
  return sharedNames?.get(normalizeImportedName(name));
}

/** The lines Scryfall is asked a close name for: the first dozen it does not know. */
function linesAsked(
  preview: ImportPreviewState<PreviewedList>
): readonly UnfoundLine[] {
  return unfoundLines(preview.list, preview.lookup)
    .filter((line) => !cardsSharing(line, preview))
    .slice(0, MAX_LINES_ASKED);
}

/**
 * Looks each name up in turn, until the last one, a failure or `signal`. A failure is logged and
 * ends the asking: the offers are a help, and Scryfall is in trouble or refusing requests.
 */
async function askForCards(
  names: readonly string[],
  signal: AbortSignal,
  onFound: (name: string, card: ScryfallCard) => void
): Promise<void> {
  try {
    await forEachSequential(names, async (name) => {
      signal.throwIfAborted();
      const card = await findCloseCard(name, signal);
      if (card && !signal.aborted) onFound(name, frontOfReversible(card));
    });
  } catch (error) {
    if (signal.aborted) return;
    logScryfallLookupFailure(error, "ImportDialog.offers", {
      blocked: "Close names not asked for during a 429 block",
      failed: "Close name lookup failed",
    });
  }
}

/**
 * Offers a card for each line of the preview that has none.
 *
 * @param preview - the preview on screen, or null; keep its identity while it is the same preview
 * @param asking - false once no offer is wanted any more: the dialog closed, or the import started
 */
export function useImportCorrections<List extends PreviewedList>(
  preview: ImportPreviewState<List> | null,
  asking: boolean
): ImportCorrections<List> {
  const [state, setState] = useState<OfferState>({ of: null, ...NO_OFFERS });
  const lookup = preview?.lookup ?? null;
  const { cardByName, answered, taken } =
    state.of === lookup ? state : NO_OFFERS;

  useEffect(() => {
    if (!asking || !preview) return;
    const names = [...new Set(linesAsked(preview).map((line) => line.name))];
    if (names.length === 0) return;
    const wanted = new AbortController();
    void askForCards(names, wanted.signal, (name, card) =>
      setState(
        offersOf(preview.lookup, ({ cardByName }) => ({
          cardByName: new Map(cardByName).set(name, card),
        }))
      )
    ).then(() => {
      if (!wanted.signal.aborted) {
        setState(offersOf(preview.lookup, () => ({ answered: true })));
      }
    });
    return () => wanted.abort();
  }, [preview, asking]);

  const toggle = (id: LineId, card: ScryfallCard) =>
    setState(
      offersOf(lookup, (known) => {
        const next = new Map(known.taken);
        if (next.get(id) === card) next.delete(id);
        else next.set(id, card);
        return { taken: next };
      })
    );

  if (!preview) return { offers: [], answered, corrected: null, toggle };

  const asked = new Set(linesAsked(preview).map((line) => line.id));
  const offers = unfoundLines(preview.list, preview.lookup).flatMap((line) => {
    const close = asked.has(line.id) ? cardByName.get(line.name) : undefined;
    const cards = cardsSharing(line, preview) ?? (close ? [close] : []);
    return cards.map((card): CardOffer => {
      const printingUsed = printingUsedInstead(line, card, preview.lookup);
      return { line, card, taken: taken.get(line.id) === card, printingUsed };
    });
  });
  const list = correctList(preview.list, taken);
  return {
    offers,
    answered,
    corrected: {
      list,
      lookup: correctLookup(list, preview.lookup, taken),
    },
    toggle,
  };
}
