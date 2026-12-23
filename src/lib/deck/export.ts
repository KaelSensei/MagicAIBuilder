/**
 * The deck export entry point: every shipped export target, by name, and
 * {@link exportDeck}, which runs one under the export contract (I-50
 * requirement 1).
 *
 * Deck interchange. Each target's exporter lives in `./exports/<target>.ts`;
 * callers import from this file only, so the folder can change behind it.
 * Targets: plain text, Moxfield, MTG Arena, MTGO, Cockatrice, XMage, Forge,
 * Tabletop Simulator, table text, TappedOut, Archidekt, MTGGoldfish and EDHREC. The `exportX` functions
 * return the text alone, for callers that need no file name or notices. The
 * printable registration sheet (`registrationSheetExport`) and the page for a
 * screen reader (`spokenTextExport`) follow the same contract but also take
 * locale labels, so they are not among `EXPORT_TARGETS`.
 *
 * @module deck/export
 */
import type { Deck } from "./types";
import {
  NO_EXPORT_OPTIONS,
  type ExportContext,
  type ExportRequest,
  type ExportResult,
  type ExportTarget,
  type Exporter,
} from "./exports/contract";
import { plainTextExport } from "./exports/plain-text";
import { moxfieldExport } from "./exports/moxfield";
import { arenaExport } from "./exports/arena";
import { mtgoExport } from "./exports/mtgo";
import { tappedOutExport } from "./exports/tappedout";
import { archidektExport } from "./exports/archidekt";
import { goldfishExport } from "./exports/goldfish";
import { edhrecExport } from "./exports/edhrec";
import { cockatriceExport } from "./exports/cockatrice";
import { xmageExport } from "./exports/xmage";
import { forgeExport } from "./exports/forge";
import { tableTextExport } from "./exports/table-text";
import { tabletopSimulatorExport } from "./exports/tabletop-simulator";

export { exportPlainText } from "./exports/plain-text";
export { exportMoxfield } from "./exports/moxfield";
export {
  arenaCoverage,
  exportArena,
  type ArenaCoverage,
} from "./exports/arena";
export { exportMTGO } from "./exports/mtgo";
export { exportTappedOut } from "./exports/tappedout";
export { exportArchidekt } from "./exports/archidekt";
export { exportGoldfish } from "./exports/goldfish";
export { exportEdhrec } from "./exports/edhrec";
export { exportCockatrice } from "./exports/cockatrice";
export { exportXmage } from "./exports/xmage";
export { exportForge } from "./exports/forge";
export { exportTableText } from "./exports/table-text";
export { sideboardApartFromCompanion } from "./exports/sideboard";
export { uncheckedNames } from "./exports/name-rules";
export {
  VERIFIED_IMPORTS,
  isUntested,
  type VerifiedImport,
  type VerifiedImports,
} from "./exports/verified-imports";
export {
  EXPORT_TARGETS,
  NO_EXPORT_CONTEXT,
  NO_EXPORT_OPTIONS,
  exportContextOf,
  type ExportContext,
  type ExportNotice,
  type ExportOptions,
  type ExportRequest,
  type ExportResult,
  type ExportSourceZone,
  type ExportTarget,
} from "./exports/contract";
export {
  registrationSheetExport,
  type RegistrationSheetLabels,
} from "./exports/registration-sheet";
export { spokenTextExport, type SpokenTextLabels } from "./exports/spoken-text";

const EXPORTERS: Readonly<Record<ExportTarget, Exporter>> = {
  moxfield: moxfieldExport,
  arena: arenaExport,
  mtgo: mtgoExport,
  cockatrice: cockatriceExport,
  xmage: xmageExport,
  forge: forgeExport,
  tts: tabletopSimulatorExport,
  tabletext: tableTextExport,
  tappedout: tappedOutExport,
  archidekt: archidektExport,
  goldfish: goldfishExport,
  edhrec: edhrecExport,
  plaintext: plainTextExport,
};

/**
 * Exports `deck` to `target` with no option ticked: its content, file name,
 * MIME type and a notice for every card the target drops or moves. Pure: the
 * same deck and context give the same result, byte for byte (I-50
 * requirement 1.5).
 *
 * @param deck - the deck to export; it is not changed
 * @param target - one of the shipped targets
 * @param context - the platform facts of the deck's printings; each card's
 *   layout, and so its name for the target, comes from here only
 */
export function exportDeck(
  deck: Deck,
  target: ExportTarget,
  context: ExportContext
): ExportResult {
  return exportDeckWithOptions(deck, target, {
    context,
    options: NO_EXPORT_OPTIONS,
  });
}

/**
 * Exports `deck` to `target` with what the player chose to add, such as the
 * description and the Considering cards in a Cockatrice file. Pure, like
 * {@link exportDeck}: the same deck, context and options give the same bytes
 * (I-50 requirement 1.5).
 *
 * @param deck - the deck to export; it is not changed
 * @param target - one of the shipped targets
 * @param request - the platform facts of the deck's printings and the
 *   player's options; a target ignores an option it has no place for
 */
export function exportDeckWithOptions(
  deck: Deck,
  target: ExportTarget,
  request: ExportRequest
): ExportResult {
  return EXPORTERS[target](deck, request.context, request.options);
}
