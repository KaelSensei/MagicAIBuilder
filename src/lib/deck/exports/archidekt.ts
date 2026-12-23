/**
 * The Archidekt deck export: counted sections, each card tagged with its
 * category in Archidekt's bracket syntax.
 *
 * Deck interchange. Keeps the Sideboard and Considering zones as their own
 * sections.
 *
 * @module deck/exports/archidekt
 */
import { deckAsItsFormatReadsIt } from "@/lib/deck/leftover-commander";
import type { Deck, DeckCard } from "@/lib/deck/types";
import {
  textDownload,
  type ExportContext,
  type ExportResult,
} from "./contract";
import { exportName } from "./name-rules";
import { droppedCompanion, leftoverCommandersMoved } from "./notices";

/**
 * @returns the app category as an Archidekt bracket tag, e.g. ` [Ramp]`, or
 *   nothing for "commander": Archidekt keeps that tag for the command zone,
 *   and this line is of a card outside it
 */
function archidektCategoryTag(category: string): string {
  if (category === "commander") return "";
  return ` [${category.charAt(0).toUpperCase()}${category.slice(1)}]`;
}

/** @returns `"<qty>x <name> [Category]"`, the name in Archidekt's rule */
function archidektCardLine(card: DeckCard, context: ExportContext): string {
  const name = exportName("archidekt", card, context);
  return `${card.quantity}x ${name}${archidektCategoryTag(card.category)}`;
}

/** A counted Archidekt section: its heading, and the cards it holds. */
interface ArchidektSection {
  readonly heading: string;
  readonly cards: readonly DeckCard[];
}

/**
 * Appends a counted Archidekt section without emitting an empty zone.
 * @param lines Export lines being built.
 * @param section The section's heading and cards.
 * @param context The export context the names are spelled with.
 * @returns Nothing.
 */
function appendArchidektSection(
  lines: string[],
  { heading, cards }: ArchidektSection,
  context: ExportContext
): void {
  if (cards.length === 0) return;
  const count = cards.reduce((sum, card) => sum + card.quantity, 0);
  lines.push("", `${heading} (${count})`);
  for (const card of cards) lines.push(archidektCardLine(card, context));
}

/**
 * Archidekt format — sections with card counts, each card tagged with its
 * category in Archidekt's bracket syntax so the categorisation survives the
 * round trip. `{top}` pins the commander's category as premier, which is what
 * makes Archidekt display the card in the command zone.
 */
export function exportArchidekt(stored: Deck, context: ExportContext): string {
  const deck = deckAsItsFormatReadsIt(stored);
  const lines: string[] = [];
  if (deck.commander || deck.partner) {
    const cmdCount = (deck.commander ? 1 : 0) + (deck.partner ? 1 : 0);
    lines.push(`Commander (${cmdCount})`);
    for (const commander of [deck.commander, deck.partner]) {
      if (!commander) continue;
      const name = exportName("archidekt", commander, context);
      lines.push(`1x ${name} [Commander{top}]`);
    }
    lines.push("");
  }
  const mainCards = deck.cards.filter((card) => card.zone === "main");
  const mainCount = mainCards.reduce((s, c) => s + c.quantity, 0);
  lines.push(`Mainboard (${mainCount})`);
  for (const card of mainCards) lines.push(archidektCardLine(card, context));
  appendArchidektSection(
    lines,
    {
      heading: "Sideboard",
      cards: deck.cards.filter((card) => card.zone === "sideboard"),
    },
    context
  );
  appendArchidektSection(
    lines,
    {
      heading: "Considering",
      cards: deck.cards.filter((card) => card.zone === "maybeboard"),
    },
    context
  );
  return lines.join("\n");
}

/**
 * The Archidekt export as an {@link ExportResult}. It has no companion
 * section, so the companion gets a `cardDropped` notice; Sideboard and
 * Considering keep their own sections.
 */
export function archidektExport(
  deck: Deck,
  context: ExportContext
): ExportResult {
  return {
    content: exportArchidekt(deck, context),
    ...textDownload(deck, "archidekt"),
    notices: [...leftoverCommandersMoved(deck), ...droppedCompanion(deck)],
  };
}
