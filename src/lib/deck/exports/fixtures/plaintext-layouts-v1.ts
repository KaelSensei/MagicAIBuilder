/**
 * `plaintext/layouts-v1`: the plain-text export of
 * {@link EXPORT_LAYOUT_DECK_V1}, one card of each layout a name rule maps.
 *
 * Unverified as a file: no person has yet recorded a successful import of
 * this content (I-50 requirement 1.4). Its name rule, Scryfall's full name,
 * is verified by the app's own import: `deck-import.roundtrip.test.ts` reads
 * the same six cards back from a plain-text export, main deck only
 * (`exports/name-rules.ts`).
 * The layouts come from the fixture's export context, as the export dialog
 * reads them.
 *
 * @module deck/exports/fixtures/plaintext-layouts-v1
 */
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";

/** The plain-text name contract per layout, version 1. */
export const PLAINTEXT_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "plaintext/layouts-v1",
  target: "plaintext",
  verifiedImport: null,
  input: EXPORT_LAYOUT_DECK_V1,
  context: EXPORT_LAYOUT_CONTEXT_V1,
  expected: {
    content: [
      "Commander",
      "1 Esika, God of the Tree // The Prismatic Bridge",
      "",
      "Deck",
      "1 Fire // Ice",
      "1 Bonecrusher Giant // Stomp",
      "1 Akki Lavarunner // Tok-Tok, Volcano Born",
      "1 Delver of Secrets // Insectile Aberration",
      "1 Bruna, the Fading Light",
    ].join("\n"),
    fileName: "every_layout_plaintext.txt",
    mimeType: "text/plain",
    notices: [],
  },
};
