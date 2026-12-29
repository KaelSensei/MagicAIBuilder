/**
 * Adds a decklist the player previewed, pasted or fetched from a URL, to the open deck, and reports
 * what the deck took (I-01).
 *
 * The deck store refuses a card already at its copy limit, and takes only the copies that fit
 * when a line asks for more (CR 100.2a, CR 903.5b); it says which. The command-zone setters
 * return nothing, so the import reads the deck once each has settled: a partner the commander
 * cannot pair with (CR 702.124a), a companion without a commander, or a save the server
 * refused leaves the slot without the card, and the store's own notice says why. A line whose
 * save failed is not counted either: the store has taken its copies back off the deck.
 *
 * The count is the copies the deck took: one for a command-zone card, and for a decklist line as
 * many as joined, which is what the player reads in the deck's own count.
 *
 * @module components/deck/deck-import
 */
import { forEachSequential } from "@/lib/async/sequential";
import type { CommandZoneSlot, ImportResult } from "@/lib/deck/import";
import {
  COMMAND_ZONE_SLOTS,
  printingOfLine,
  type DecklistLine,
  type NamedPrintings,
} from "@/lib/deck/import-printings";
import {
  addedPrintings,
  pinnedAmong,
  type AddedPrintings,
  type DeckRows,
} from "@/lib/deck/added-printings";
import type { CardAdditionResult } from "@/lib/deck/card-addition";
import type { DeckFormat } from "@/lib/deck/formats";
import type { DeckStore } from "@/lib/deck/store";
import type { CommandZonePrinting, DeckZone } from "@/lib/deck/types";
import type { UrlImportCard } from "@/lib/import/url-import";
import type { RuledPrintings } from "@/lib/printing/ask-printing-rule";
import type { ScryfallCard } from "@/lib/scryfall/types";
import {
  buildScryfallNameIndex,
  normalizeImportedName,
} from "@/lib/scryfall/name-index";
import { frontOfReversible } from "@/lib/scryfall/reversible";

/** The deck an import creates, on a page that has none open for the list to join. */
export interface NewImportDeck {
  /** The format the list is read in, until its source names another. */
  readonly format: DeckFormat;
  /**
   * Creates the deck and opens it, as the player confirms the import. Answers false, once it has
   * told the player why, when the deck could not be created.
   */
  readonly create: (format: DeckFormat) => Promise<boolean>;
}

/** A command-zone card Scryfall found. */
interface PlannedCommandZoneCard {
  readonly slot: CommandZoneSlot;
  readonly card: ScryfallCard;
  /** `source` when the card is in the printing the list names. */
  readonly printing?: "source";
}

/** A decklist line whose card Scryfall found. */
interface PlannedLine {
  readonly card: ScryfallCard;
  /** `source` when the card is in the printing the line names; the player's rule decides when omitted. */
  readonly printing?: "source";
  readonly quantity: number;
  readonly zone: DeckZone;
}

/** Asks for the printings of a list of names; never throws. */
export type PrintingsByRule = (
  names: readonly string[]
) => Promise<RuledPrintings>;

/** What an import adds, in order: the command zone first, then each decklist line. */
export interface DeckImportPlan {
  readonly commandZone: readonly PlannedCommandZoneCard[];
  readonly lines: readonly PlannedLine[];
}

/** Whether the import keeps at least one printing its source names. */
export function keepsNamedPrinting({
  commandZone,
  lines,
}: DeckImportPlan): boolean {
  return [...commandZone, ...lines].some(({ printing }) => printing);
}

/**
 * Why the deck refused a card: the store's own reasons for an add, or a command-zone slot
 * that does not hold the card once its setter has settled.
 */
export type DeckImportRefusal =
  | Extract<
      CardAdditionResult,
      { readonly kind: "at-copy-limit" | "basic-land-held" | "not-saved" }
    >
  | { readonly kind: "command-zone-unchanged" };

/** A card the deck refused, named as Scryfall prints it. */
export interface RefusedCard {
  readonly name: string;
  readonly refusal: DeckImportRefusal;
}

/** What the player reads of an import beside its count. */
export type ImportReport = Pick<
  Extract<DeckImportOutcome, { readonly kind: "imported" }>,
  "shortened" | "refused" | "printings"
>;

/** Every line joined in full and there is nothing to say of its printing, or no import has run. */
export const NOTHING_TO_REPORT: ImportReport = { shortened: [], refused: [] };

/** A card the deck took in fewer copies than the decklist asks for, named as Scryfall prints it. */
export type ShortenedCard = { readonly name: string } & Omit<
  Extract<CardAdditionResult, { readonly kind: "partly-added" }>,
  "kind"
>;

/**
 * What an import did. `imported` counts the copies the deck took, and lists
 * the shortened and the refused ones, each name once per list; `no-open-deck` means the deck
 * closed before the import ended.
 */
export type DeckImportOutcome =
  | {
      readonly kind: "imported";
      readonly added: number;
      readonly shortened: readonly ShortenedCard[];
      readonly refused: readonly RefusedCard[];
      /**
       * How the printings of the new rows were chosen (I-57 requirement 3.5). Absent unless the
       * player saved a printing rule, and the list left it a card to choose for or they asked for it.
       * Without a rule, the cards they pinned only.
       */
      readonly printings?: AddedPrintings;
    }
  | { readonly kind: "no-open-deck" };

/**
 * The store actions an import calls, and a read of the open deck's cards, taken once a command-zone
 * setter has settled and around the whole import; `undefined` when no deck is open.
 */
export type DeckImportActions = Pick<
  DeckStore,
  "addCard" | "setCommander" | "setPartner" | "setCompanion"
> & {
  readonly openDeck: () => DeckRows | undefined;
  /** The printings the player's saved rule gives, asked for the whole list at once (I-57 3.6). */
  readonly printingsByRule: PrintingsByRule;
};

/** What adding one card did. */
type CardOutcome =
  CardAdditionResult | { readonly kind: "command-zone-unchanged" };

/** One card the import tried to add, and what came of it. */
interface ImportedCard {
  readonly name: string;
  /** The copies asked for. */
  readonly quantity: number;
  readonly outcome: CardOutcome;
}

/** The store action that fills each command-zone slot. */
const SEAT_IN = {
  commander: "setCommander",
  partner: "setPartner",
  companion: "setCompanion",
} as const satisfies Record<CommandZoneSlot, keyof DeckImportActions>;

/** No printing found: every line goes by its name. */
const NO_PRINTINGS: NamedPrintings = new Map();

/** The card a line resolves to, and whether it is in the printing the line names. */
type FoundCard = Pick<PlannedLine, "card" | "printing">;

/**
 * Finds each line's card among those Scryfall returned: the printing the line names, else the card
 * its name found. The text and the URL import share it.
 *
 * @param foundCards - The cards Scryfall returned; of two with the same name, a line without a
 *   printing takes the last
 * @param printings - The printings it found among those the lines name
 * @returns The lookup of one line, undefined when neither its printing nor its name was found
 */
function cardFinder(
  foundCards: readonly ScryfallCard[],
  printings: NamedPrintings
): (line: DecklistLine) => FoundCard | undefined {
  const byName = buildScryfallNameIndex(foundCards);
  return (line) => {
    const inPrinting = printingOfLine(line, printings);
    if (inPrinting) {
      return { card: frontOfReversible(inPrinting), printing: "source" };
    }
    const card = byName.get(normalizeImportedName(line.name));
    return card && { card: frontOfReversible(card) };
  };
}

/**
 * The import of a previewed text decklist: each line Scryfall found a card for, in the printing
 * the line names, else in the one its name found. A name it did not find is left out; the
 * preview already lists it.
 *
 * @param parsed - The decklist as the text parser read it
 * @param foundCards - The cards Scryfall returned for the decklist; of two with the same name, a
 *   line without a printing takes the last
 * @param printings - The printings it found among those the lines name
 * @returns The cards to add, command zone first
 */
export function planTextImport(
  parsed: Pick<
    ImportResult,
    CommandZoneSlot | "commandZonePrintings" | "cards"
  >,
  foundCards: readonly ScryfallCard[],
  printings: NamedPrintings = NO_PRINTINGS
): DeckImportPlan {
  const find = cardFinder(foundCards, printings);
  return {
    commandZone: COMMAND_ZONE_SLOTS.flatMap((slot) => {
      const name = parsed[slot];
      const printing = parsed.commandZonePrintings?.[slot];
      const found = name ? find({ name, printing }) : undefined;
      return found ? [{ slot, ...found }] : [];
    }),
    lines: parsed.cards.flatMap((line) => {
      const found = find(line);
      return found
        ? [{ ...found, quantity: line.quantity, zone: line.zone ?? "main" }]
        : [];
    }),
  };
}

/** The command-zone slot the source site gives the card, if any; a partner is a commander too. */
function slotOf(card: UrlImportCard): CommandZoneSlot | undefined {
  if (card.isPartner) return "partner";
  if (card.isCommander) return "commander";
  return card.isCompanion ? "companion" : undefined;
}

/**
 * The import of a deck fetched from a URL: each card Scryfall found, in the printing the site
 * names, else in the one its name found. A name it did not find is left out; the preview already
 * lists it.
 *
 * @param cards - The deck's cards, as the source site's importer read them
 * @param foundCards - The cards Scryfall returned for them
 * @param printings - The printings it found among those the site names
 * @returns The cards to add, command zone first
 */
export function planUrlImport(
  cards: readonly UrlImportCard[],
  foundCards: readonly ScryfallCard[],
  printings: NamedPrintings = NO_PRINTINGS
): DeckImportPlan {
  const find = cardFinder(foundCards, printings);
  const planned = cards.flatMap((line) => {
    const found = find(line);
    return found ? [{ line, found, slot: slotOf(line) }] : [];
  });
  return {
    commandZone: COMMAND_ZONE_SLOTS.flatMap((slot) =>
      planned
        .filter((card) => card.slot === slot)
        .map(({ found }) => ({ slot, ...found }))
    ),
    lines: planned.flatMap(({ line, found, slot }) =>
      slot ? [] : [{ ...found, quantity: line.quantity, zone: line.zone }]
    ),
  };
}

/**
 * Adds the planned cards to the open deck one after another, and reports what the deck took.
 *
 * @param plan - The cards to add, from {@link planTextImport} or {@link planUrlImport}
 * @param actions - The deck store's actions and a read of the open deck
 * @param usesRuleForAll - The player asked that their printing rule replace the printings the list
 *   names (I-57 requirement 3.2); a card the rule has no answer for keeps the list's
 * @returns The copies added, the cards shortened and refused, or `no-open-deck` when no deck was open
 */
export async function importIntoDeck(
  plan: DeckImportPlan,
  actions: DeckImportActions,
  usesRuleForAll = false
): Promise<DeckImportOutcome> {
  // Before the first write: a wait between two would look like the end of the import.
  const toRule = [...plan.commandZone, ...plan.lines].filter(
    ({ printing }) => usesRuleForAll || !printing
  );
  const ruled =
    toRule.length > 0
      ? await actions.printingsByRule(toRule.map(({ card }) => card.name))
      : null;
  const printingOf = ({ card, printing }: FoundCard) => {
    const byRule = ruled?.byName.get(card.name);
    return usesRuleForAll ? (byRule ?? printing) : (printing ?? byRule);
  };
  // Only a player with a rule reads how the printings were chosen. Who asked for it hears it even
  // when no answer came: the list's printings were then kept.
  const isRuleInPlay = usesRuleForAll || ruled?.hasRule === true;
  const isPinInPlay = ruled !== null && ruled.byName.size > 0;
  const before = isRuleInPlay || isPinInPlay ? actions.openDeck() : undefined;
  const imported: ImportedCard[] = [];
  await forEachSequential(plan.commandZone, async (planned) => {
    imported.push({
      name: planned.card.name,
      quantity: 1,
      outcome: await seat(planned, printingOf(planned) ?? "as-found", actions),
    });
  });
  await forEachSequential(plan.lines, async (line) => {
    const { card, ...addition } = line;
    const printing = printingOf(line) ?? "owned-first";
    imported.push({
      name: card.name,
      quantity: addition.quantity,
      outcome: await actions.addCard(card, { ...addition, printing }),
    });
  });
  const outcome = tally(imported);
  const after = before && actions.openDeck();
  if (outcome.kind !== "imported" || !before || !after) return outcome;
  const added = addedPrintings(before, after);
  return { ...outcome, printings: isRuleInPlay ? added : pinnedAmong(added) };
}

/** Sets a command-zone card, then reads whether the slot holds it. */
async function seat(
  { slot, card }: PlannedCommandZoneCard,
  printing: CommandZonePrinting,
  actions: DeckImportActions
): Promise<CardOutcome> {
  await actions[SEAT_IN[slot]](card, printing);
  const deck = actions.openDeck();
  if (!deck) return { kind: "no-open-deck" };
  return deck[slot]?.name === card.name
    ? { kind: "added" }
    : { kind: "command-zone-unchanged" };
}

/**
 * Counts the copies the deck took, adds up the copies of each shortened name (its main-deck and
 * Considering lines, say), and lists each refused name once, with its first reason.
 */
function tally(imported: readonly ImportedCard[]): DeckImportOutcome {
  let added = 0;
  const shortened = new Map<string, ShortenedCard>();
  const refused = new Map<string, RefusedCard>();
  for (const { name, quantity, outcome } of imported) {
    switch (outcome.kind) {
      case "no-open-deck":
        return { kind: "no-open-deck" };
      case "added":
        added += quantity;
        break;
      case "partly-added": {
        added += outcome.copies;
        const earlier = shortened.get(name);
        shortened.set(name, {
          name,
          copies: outcome.copies + (earlier?.copies ?? 0),
          requested: outcome.requested + (earlier?.requested ?? 0),
          format: outcome.format,
        });
        break;
      }
      case "at-copy-limit":
      case "basic-land-held":
      case "not-saved":
      case "command-zone-unchanged":
        if (!refused.has(name)) refused.set(name, { name, refusal: outcome });
        break;
      default: {
        const exhaustive: never = outcome;
        return exhaustive;
      }
    }
  }
  return {
    kind: "imported",
    added,
    shortened: [...shortened.values()],
    refused: [...refused.values()],
  };
}
