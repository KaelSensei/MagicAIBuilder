/**
 * From the edited text of a build to the one edit that saves it (I-55 3.5).
 *
 * Deck building, client application. The text is read and compared by the main build's Bulk Edit
 * (`bulk-edit-lookup.ts`), on the build read as a deck. This module turns the answer into edits of
 * the build, made together: a line the text leaves as it is gets none, so what the main build
 * changed since the text was shown stays.
 *
 * Not responsible for the limits of a build and its copies (`build-edits.ts`), nor for sending.
 *
 * @module deck/builds/build-bulk-edit
 */
import {
  lineKey,
  type BulkEdit,
  type BulkEditRejection,
} from "@/lib/deck/bulk-edit";
import {
  COMMAND_SLOTS,
  commandSlotOf,
  type CommandSlot,
} from "@/lib/deck/bulk-edit-command-zone";
import { resolveEditedList } from "@/lib/deck/bulk-edit-lookup";
import { sameCard } from "@/lib/deck/deck-build";
import type { ImportResult } from "@/lib/deck/import";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import { addCardPayload } from "@/lib/deck/store-factories";
import type { PrintingColumns } from "@/lib/deck/types";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { deckOfBuild } from "./build-deck";
import type { BuildEdit, EditableBuild, SingleBuildEdit } from "./build-edit";
import { inSlot } from "./build-moves";
import { buildCardOf, buildListOf, type BuildCard } from "./build-rows";
import { buildView, type BuildView } from "./build-view";

/** What the reading of a list reaches through. */
export interface ListEditPorts {
  /** The printing the player owns, or null to keep the one found. Never throws. */
  readonly ownedPrinting: (
    card: ScryfallCard
  ) => Promise<PrintingColumns | null>;
  /** What the player's saved rule gives these cards, by name. Never throws. */
  readonly printingsByRule: (
    names: readonly string[]
  ) => Promise<ReadonlyMap<string, PrintingColumns>>;
  /** Told how many cards are looked up, before each lookup. */
  readonly onLookUp: (count: number) => void;
}

/** Why a build cannot be what the text says; nothing is then changed. */
export type ListRejection =
  | BulkEditRejection
  /** Lines that name no card. */
  | { readonly status: "unreadLines"; readonly lines: readonly string[] }
  /** Two lines of one zone ask for the card in two printings; a build's line has one (1.3). */
  | { readonly status: "twoPrintings"; readonly name: string }
  /** A commander or companion the main build has too: its printing is the main build's (1.3). */
  | { readonly status: "slotPrinting"; readonly name: string };

/** What an edited list comes to. */
export type ListEdit =
  | { readonly status: "ready"; readonly edit: BuildEdit }
  | { readonly status: "unchanged" }
  | ListRejection;

/**
 * @param build - the build as its text was shown
 * @param parsed - the edited text
 * @throws {CardLookupError} when Scryfall did not answer
 */
export async function editFromList(
  build: EditableBuild,
  parsed: ImportResult,
  ports: ListEditPorts
): Promise<ListEdit> {
  if (parsed.errors.length > 0) {
    return { status: "unreadLines", lines: parsed.errors };
  }
  const resolution = await resolveEditedList(
    deckOfBuild(build, ""),
    parsed,
    ports.onLookUp
  );
  if (resolution.status !== "ready") return resolution;

  const { edit } = resolution;
  const view = buildView(build);
  const lines = lineSteps(view, edit);
  if ("status" in lines) return lines;
  const reprinted = slotPrintingSteps(build, view, edit);
  if ("status" in reprinted) return reprinted;
  const cardFor = await cardPicker({ main: build.main, view }, edit, ports);
  return {
    status: "ready",
    edit: {
      kind: "together",
      edits: [
        ...reprinted,
        ...seatSteps(edit, cardFor),
        ...lines.map((line) => lineEdit(line, cardFor)),
      ],
    },
  };
}

/** What the text asks of one line. */
interface LineStep {
  readonly key: string;
  /** The line's card in the build; null for a line it does not have. */
  readonly held: BuildCard | null;
  readonly quantity: number;
  readonly printing: PrintingColumns | null;
  readonly addition: BulkEdit["additions"][number] | null;
}

/** The steps on the build's lines, at most one for each. */
function lineSteps(
  view: BuildView,
  { removedCardIds, quantityChanges, printingChanges, additions }: BulkEdit
): readonly LineStep[] | ListRejection {
  const removed = new Set(removedCardIds);
  const quantities = new Map(
    quantityChanges.map(({ cardId, quantity }) => [cardId, quantity])
  );
  const printings = new Map(
    printingChanges.map(({ cardId, to }) => [cardId, to])
  );
  const steps = new Map<string, LineStep>();
  for (const { key, card } of view.lines) {
    const quantity = removed.has(key) ? 0 : quantities.get(key);
    const printing = printings.get(key) ?? null;
    if (quantity === undefined && printing === null) continue;
    steps.set(key, {
      key,
      held: card,
      quantity: quantity ?? card.quantity,
      printing,
      addition: null,
    });
  }
  const kept = new Set(
    view.lines.flatMap(({ key }) => (removed.has(key) ? [] : [key]))
  );
  for (const addition of additions) {
    const { card, quantity, zone } = addition;
    const key = lineKey(card.name, zone);
    if (kept.has(key) || steps.get(key)?.addition) {
      return { status: "twoPrintings", name: card.name };
    }
    steps.set(key, { key, held: null, quantity, printing: null, addition });
  }
  return [...steps.values()];
}

/** Gives a card the text adds its printing. */
type CardFor = (addition: {
  readonly card: ScryfallCard;
  readonly printing?: unknown;
}) => BuildCard;

function lineEdit(
  { held, quantity, printing, addition }: LineStep,
  cardFor: CardFor
): SingleBuildEdit {
  if (addition) {
    const { zone } = addition;
    const card = { ...cardFor(addition), quantity, zone };
    return { kind: "setLine", name: card.name, zone, quantity, card };
  }
  if (!held) throw new Error("A step is about a line held or a card added");
  const { name, zone } = held;
  return {
    kind: "setLine",
    name,
    zone,
    quantity,
    card: printing ? { ...held, ...printing, quantity } : null,
  };
}

/** The slots that keep their card in another printing. */
function slotPrintingSteps(
  { main }: EditableBuild,
  view: BuildView,
  { printingChanges }: BulkEdit
): readonly SingleBuildEdit[] | ListRejection {
  const inMain = buildListOf(main).commandZone;
  const steps: SingleBuildEdit[] = [];
  for (const { cardId, to } of printingChanges) {
    const slot = COMMAND_SLOTS.find((id) => id === cardId);
    const card = view.slots.find((held) => held.slot === slot)?.card;
    if (!slot || !card) continue;
    if (sameCard(inMain[slot], card.name)) {
      return { status: "slotPrinting", name: card.name };
    }
    steps.push({ kind: "setSlot", slot, card: { ...card, ...to } });
  }
  return steps;
}

function seatSteps(
  { commandZone }: BulkEdit,
  cardFor: CardFor
): readonly SingleBuildEdit[] {
  if (!commandZone) return [];
  const { clearedSlots, cards } = commandZone;
  const seated = new Map<CommandSlot, BuildCard>(
    cards.map((addition) => [
      addition.slot,
      inSlot(cardFor(addition), addition.slot),
    ])
  );
  return clearedSlots.map((slot) => ({
    kind: "setSlot",
    slot,
    card: seated.get(slot) ?? null,
  }));
}

/**
 * How each card the text adds gets its printing: the one its line names; else the one the deck
 * holds it in already, the build's own first; else the one the player's rule gives, an owned one,
 * and the one found, as in the main build (I-57, D-46).
 */
async function cardPicker(
  { main, view }: Pick<EditableBuild, "main"> & { readonly view: BuildView },
  { additions, commandZone }: BulkEdit,
  { ownedPrinting, printingsByRule }: ListEditPorts
): Promise<CardFor> {
  const held = new Map(
    [
      ...main.filter((row) => commandSlotOf(row) !== null),
      ...main.filter((row) => commandSlotOf(row) === null).toReversed(),
      ...view.slots.flatMap(({ card }) => card ?? []),
      ...view.lines.map(({ card }) => card),
    ].map((card) => [normalizeImportedName(card.name), card])
  );
  const seated = commandZone?.cards ?? [];
  const isNew = ({ card, printing }: Parameters<CardFor>[0]) =>
    !printing && !held.has(normalizeImportedName(card.name));
  const newNames = [...additions, ...seated]
    .filter(isNew)
    .map(({ card }) => card.name);
  const ruled =
    newNames.length > 0 ? await printingsByRule(newNames) : new Map();
  // A command slot has never taken an owned printing by itself (`CommandZonePrinting`).
  const owned = new Map(
    await Promise.all(
      additions
        .filter((line) => isNew(line) && !ruled.has(line.card.name))
        .map(
          async ({ card }) => [card.name, await ownedPrinting(card)] as const
        )
    )
  );
  return ({ card, printing }) => {
    const row = buildCardOf(addCardPayload(makeDeckCard(card)));
    if (printing) return { ...row, printingSource: "explicit" };
    const deckHas = held.get(normalizeImportedName(card.name));
    return deckHas
      ? { ...row, ...printingOf(deckHas) }
      : { ...row, ...(ruled.get(card.name) ?? owned.get(card.name)) };
  };
}

const printingOf = ({
  scryfallId,
  imageUri,
  artCropUri,
  price,
  priceEur,
  printingSource,
}: BuildCard): PrintingColumns => ({
  scryfallId,
  imageUri,
  artCropUri,
  price,
  priceEur,
  printingSource,
});
