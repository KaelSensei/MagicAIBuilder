/**
 * What the export dialog offers for a deck: its owner everything, a visitor
 * what the deck's page can feed (I-50 requirement 5.2).
 *
 * Deck interchange, pure. A share link's allowlist leaves out each card's
 * printing (`shared-deck-select.ts`), and some targets write it, or spell a
 * card's name by it: without it their file would differ from the owner's, so
 * the dialog names them as not offered instead of giving a poorer file.
 * Not responsible for: showing the offer (`ExportModal`), or the files
 * (`export.ts`).
 *
 * @module deck/export-offer
 */
import { EXPORT_TARGETS, type ExportTarget } from "./export";
import { getFormatConfig } from "./formats";
import type { Deck } from "./types";

/** What one export dialog offers. */
export interface ExportOffer {
  /** The targets with a row, in the dialog's order. */
  readonly targets: readonly ExportTarget[];
  /** The targets left out because the deck's printings are not known here. */
  readonly withheld: readonly ExportTarget[];
  /** Whether the printable proxy sheets are offered. */
  readonly proxySheets: boolean;
  /** Whether the page for a screen reader is offered: it needs the cards' rules text. */
  readonly spokenText: boolean;
}

/**
 * The targets that make sense for a deck's format. EDHREC is "a deck analysis
 * tool for the Commander format" (https://edhrec.com/faq, read 2026-12-23) and
 * its file is a commander with the deck around it, so a format without a
 * commander is not offered it.
 */
function targetsOf(deck: Pick<Deck, "format">): readonly ExportTarget[] {
  return getFormatConfig(deck.format).hasCommander
    ? EXPORT_TARGETS
    : EXPORT_TARGETS.filter((target) => target !== "edhrec");
}

/**
 * The owner's offer for a deck: every target of its format, the proxy
 * sheets and the page for a screen reader.
 *
 * @param deck - only its format is read
 */
export function ownerExportOffer(deck: Pick<Deck, "format">): ExportOffer {
  return {
    targets: targetsOf(deck),
    withheld: [],
    proxySheets: true,
    spokenText: true,
  };
}

/**
 * The targets whose file depends on the printings: it writes a set and a
 * number, a platform's card id or a picture, or it spells a multi-face name by
 * the printing's layout (`name-rules.ts`). `export-offer.test.ts` compares
 * each target's file with and without the printings, so a target whose
 * exporter changes sides fails there.
 */
const READS_PRINTINGS: ReadonlySet<ExportTarget> = new Set([
  "arena",
  "mtgo",
  "cockatrice",
  "xmage",
  "forge",
  "tts",
  "tabletext",
]);

/**
 * A visitor's offer for a deck: every target of its format when each card's
 * printing is known, and otherwise only those that write the same file without it.
 *
 * The proxy sheets and the page for a screen reader are never offered: both
 * write the rules text, which neither page's allowlist holds.
 *
 * @param deck - the deck as `viewerExportDeck` builds it from its page's rows
 */
export function viewerExportOffer(
  deck: Pick<Deck, "format" | "commander" | "partner" | "companion" | "cards">
): ExportOffer {
  const printingsKnown = [
    deck.commander,
    deck.partner,
    deck.companion,
    ...deck.cards,
  ].every((card) => card === null || card.scryfallId !== undefined);
  const isWithheld = (target: ExportTarget) =>
    !printingsKnown && READS_PRINTINGS.has(target);
  const offered = targetsOf(deck);
  return {
    targets: offered.filter((target) => !isWithheld(target)),
    withheld: offered.filter(isWithheld),
    proxySheets: false,
    spokenText: false,
  };
}
