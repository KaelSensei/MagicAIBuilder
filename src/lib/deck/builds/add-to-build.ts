/**
 * Adding one copy of a card to a build by its name (I-55 3.3).
 *
 * Deck building, client application. A card one of the two builds already holds keeps that
 * printing. A card new to the deck comes as it would to the main build: in a printing the player
 * owns, then in the one their saved printing rule gives, once the server answers (I-57, D-46).
 *
 * @module deck/builds/add-to-build
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import { addCardPayload } from "@/lib/deck/store-factories";
import type { DeckZone, PrintingColumns } from "@/lib/deck/types";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { BuildEditRefusal } from "./build-edits";
import {
  buildKey,
  shownBuild,
  type BuildAddress,
  type BuildEditor,
} from "./build-editor";
import { buildCardOf, type BuildCard } from "./build-rows";
import { buildView, mainLines, type BuildCards } from "./build-view";

/** What the add reaches through. */
export interface AddToBuildPorts {
  readonly editor: BuildEditor;
  /** The printing the player owns, or null to keep the one found. Never throws. */
  readonly ownedPrinting: (
    card: ScryfallCard
  ) => Promise<PrintingColumns | null>;
  /** What the player's rule gives, or undefined to keep the printing. Never throws. */
  readonly printingByRule: (
    deckId: string,
    name: string
  ) => Promise<PrintingColumns | undefined>;
}

/** A card to add, and where. */
export interface BuildAddition {
  readonly address: BuildAddress;
  readonly card: ScryfallCard;
  readonly zone: DeckZone;
}

const buildAt = (editor: BuildEditor, address: BuildAddress) => {
  const entry = editor.entries.getState()[buildKey(address)];
  return entry?.kind === "open" ? shownBuild(entry.build) : null;
};

/** The card as either build holds it in some zone, the build's own first. */
function heldCard(build: BuildCards, name: string): BuildCard | undefined {
  const wanted = normalizeImportedName(name);
  return [
    ...buildView(build).lines.map(({ card }) => card),
    ...mainLines(build.main).values(),
  ].find((card) => normalizeImportedName(card.name) === wanted);
}

/** @returns why the card was not added, or null */
export async function addToBuild(
  { address, card, zone }: BuildAddition,
  { editor, ownedPrinting, printingByRule }: AddToBuildPorts
): Promise<BuildEditRefusal | null> {
  const before = buildAt(editor, address);
  if (!before) return null;
  const isHeld = heldCard(before, card.name) !== undefined;
  const owned = isHeld ? null : await ownedPrinting(card);

  // Read again: the build may have changed while the owned printing was looked up.
  const build = buildAt(editor, address) ?? before;
  const key = lineKey(card.name, zone);
  const line = buildView(build).lines.find((shown) => shown.key === key)?.card;
  const isInMain = mainLines(build.main).has(key);
  const found = buildCardOf(
    addCardPayload({ ...makeDeckCard(card), ...owned })
  );
  const added = heldCard(build, card.name) ?? found;
  const refusal = editor.edit(address, {
    kind: "setLine",
    name: card.name,
    zone,
    quantity: (line?.quantity ?? 0) + 1,
    card: line || isInMain ? null : { ...added, zone, quantity: 1 },
  });
  if (refusal || isHeld) return refusal;
  // The add does not wait for the server's answer.
  void followRule(address, { card: added, zone }, { editor, printingByRule });
  return null;
}

/** Gives a card just added the printing of the player's rule, unless it left or changed since. */
async function followRule(
  address: BuildAddress,
  { card, zone }: { readonly card: BuildCard; readonly zone: DeckZone },
  {
    editor,
    printingByRule,
  }: Pick<AddToBuildPorts, "editor" | "printingByRule">
): Promise<void> {
  const columns = await printingByRule(address.deckId, card.name);
  const build = buildAt(editor, address);
  if (!columns || !build) return;
  const key = lineKey(card.name, zone);
  const line = buildView(build).lines.find((shown) => shown.key === key)?.card;
  if (line?.scryfallId !== card.scryfallId) return;
  const { quantity } = line;
  editor.complete(address, {
    kind: "setLine",
    name: card.name,
    zone,
    quantity,
    card: { ...line, ...columns },
  });
}
