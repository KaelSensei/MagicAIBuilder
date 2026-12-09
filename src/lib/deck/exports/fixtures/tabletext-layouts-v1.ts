/**
 * `tabletext/layouts-v1`: the table text export of
 * {@link EXPORT_LAYOUT_DECK_V1}, one card of each layout a name rule maps.
 *
 * Unverified: TableCommander's import page does not say how a multi-face
 * card's name is written (I-50 source 17, read 2026-12-09), so every name is
 * Scryfall's full name, the table text's unverified rule in
 * `exports/name-rules.ts`. No person has yet recorded the TableCommander
 * build and the date of a successful import of this content (I-50
 * requirement 1.4). The layouts come from the fixture's export context, as
 * the export dialog reads them; it holds no set code, so no line carries
 * `(SET) NUM` and each card gets a `printingMissing` notice.
 *
 * @module deck/exports/fixtures/tabletext-layouts-v1
 */
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";

/** The table text name contract per layout, version 1. */
export const TABLETEXT_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "tabletext/layouts-v1",
  target: "tabletext",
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
    fileName: "every_layout_tabletext.txt",
    mimeType: "text/plain",
    notices: [
      {
        kind: "printingMissing",
        cardName: "Esika, God of the Tree // The Prismatic Bridge",
        quantity: 1,
      },
      { kind: "printingMissing", cardName: "Fire // Ice", quantity: 1 },
      {
        kind: "printingMissing",
        cardName: "Bonecrusher Giant // Stomp",
        quantity: 1,
      },
      {
        kind: "printingMissing",
        cardName: "Akki Lavarunner // Tok-Tok, Volcano Born",
        quantity: 1,
      },
      {
        kind: "printingMissing",
        cardName: "Delver of Secrets // Insectile Aberration",
        quantity: 1,
      },
      {
        kind: "printingMissing",
        cardName: "Bruna, the Fading Light",
        quantity: 1,
      },
    ],
  },
};
