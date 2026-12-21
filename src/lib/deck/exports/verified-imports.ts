/**
 * Which export targets a person has tested by importing their file into the
 * target's client (I-50 requirements 1.4 and 5.5).
 *
 * Deck interchange. The export dialog labels a play-online destination
 * nobody has tested "Not yet tested with <client>", so a file built from a
 * format's published rules never reads as a promise that the client opens
 * it. Not responsible for building the files (`exportDeck`) or showing the
 * label (`ExportTargetButtons`).
 *
 * @module deck/exports/verified-imports
 */
import type { ExportTarget } from "./contract";

/** A person's record of a successful import of a target's file into its client. */
export interface VerifiedImport {
  /** The client and its version, e.g. "TappedOut web, 2026-11-20 build". */
  readonly client: string;
  /** The import date, `YYYY-MM-DD`. */
  readonly date: string;
}

/** Each export target's recorded import, `null` while no person has recorded one. */
export type VerifiedImports = Readonly<
  Record<ExportTarget, VerifiedImport | null>
>;

/**
 * Each target's recorded import of its `<target>/v1` fixture (1.4). The
 * fixture's `verifiedImport` holds the same record, and
 * `export-fixtures.test.ts` fails when the two differ, so recording an import
 * means writing it in both. No person has recorded one yet. Magic Online
 * has no free account, so it stays untested until someone can import into it
 * (I-50 testing strategy, "client acceptance").
 */
export const VERIFIED_IMPORTS: VerifiedImports = {
  moxfield: null,
  arena: null,
  mtgo: null,
  cockatrice: null,
  xmage: null,
  forge: null,
  tts: null,
  tabletext: null,
  tappedout: null,
  archidekt: null,
  goldfish: null,
  edhrec: null,
  plaintext: null,
};

/**
 * The shipped targets that are I-50 destinations, the places Commander is
 * played online (requirement 3's table): MTG Arena and Magic Online, the
 * Cockatrice, XMage and Forge clients, Tabletop Simulator, and the browser
 * tables' table text.
 * The deck sites' exports (Moxfield, TappedOut, Archidekt, MTGGoldfish,
 * EDHREC) and plain text stay I-10's (3.7), so they carry no label.
 */
const PLAY_ONLINE_TARGETS: ReadonlySet<ExportTarget> = new Set([
  "arena",
  "mtgo",
  "cockatrice",
  "xmage",
  "forge",
  "tts",
  "tabletext",
]);

/**
 * True when the export dialog labels `target` untested: a play-online
 * destination no person has recorded importing its file into its client
 * (5.5).
 *
 * @param target - A shipped export target.
 * @param imports - The recorded imports; {@link VERIFIED_IMPORTS} unless a
 *   test gives its own.
 * @returns Whether its row says "Not yet tested with <client>".
 */
export function isUntested(
  target: ExportTarget,
  imports: VerifiedImports = VERIFIED_IMPORTS
): boolean {
  return PLAY_ONLINE_TARGETS.has(target) && imports[target] === null;
}
