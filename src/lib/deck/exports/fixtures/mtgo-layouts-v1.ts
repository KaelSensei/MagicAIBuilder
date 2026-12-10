/**
 * `mtgo/layouts-v1`: the Magic Online `.dek` export of
 * {@link EXPORT_LAYOUT_DECK_V1}, one card of each layout a name rule maps.
 *
 * Unverified as a file: no person has yet recorded the Magic Online client
 * version and the date of a successful import of this content (I-50
 * requirement 1.4). The names follow `exports/name-rules.ts`: a split card's
 * halves joined by a bare slash, every other layout by its front face; every
 * rule but meld's was read in a Magic Online export. The layouts come from
 * the fixture's export context, as the export dialog reads them. The app's
 * own import reads the same six cards back from a Magic Online export
 * (`deck-import.roundtrip.test.ts`, main deck only).
 *
 * History. Notices changed in place on 2026-12-10 by I-50 slice 6, as the
 * fixture rule allows for an unverified fixture (`export-fixture.ts`); the
 * content is unchanged. The fixture's context records each printing's layout
 * and no game, so Magic Online lists none of them as far as the export
 * knows: each card keeps `CatID="0"` and gets a `notOnPlatform` notice.
 *
 * @module deck/exports/fixtures/mtgo-layouts-v1
 */
import type { ExportNotice } from "@/lib/deck/export";
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";

/** The Magic Online name contract per layout, version 1. */
export const MTGO_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "mtgo/layouts-v1",
  target: "mtgo",
  verifiedImport: null,
  input: EXPORT_LAYOUT_DECK_V1,
  context: EXPORT_LAYOUT_CONTEXT_V1,
  expected: {
    content: [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<Deck xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
      "  <NetDeckID>0</NetDeckID>",
      "  <PreconstructedDeckID>0</PreconstructedDeckID>",
      '  <Cards CatID="0" Quantity="1" Sideboard="false" Name="Esika, God of the Tree" />',
      '  <Cards CatID="0" Quantity="1" Sideboard="false" Name="Fire/Ice" />',
      '  <Cards CatID="0" Quantity="1" Sideboard="false" Name="Bonecrusher Giant" />',
      '  <Cards CatID="0" Quantity="1" Sideboard="false" Name="Akki Lavarunner" />',
      '  <Cards CatID="0" Quantity="1" Sideboard="false" Name="Delver of Secrets" />',
      '  <Cards CatID="0" Quantity="1" Sideboard="false" Name="Bruna, the Fading Light" />',
      "</Deck>",
    ].join("\n"),
    fileName: "every_layout.dek",
    mimeType: "application/xml",
    notices: [
      {
        kind: "cardMoved",
        cardName: "Esika, God of the Tree // The Prismatic Bridge",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
      ...[
        "Esika, God of the Tree // The Prismatic Bridge",
        "Fire // Ice",
        "Bonecrusher Giant // Stomp",
        "Akki Lavarunner // Tok-Tok, Volcano Born",
        "Delver of Secrets // Insectile Aberration",
        "Bruna, the Fading Light",
      ].map((cardName): ExportNotice => ({
        kind: "notOnPlatform",
        cardName,
        quantity: 1,
      })),
    ],
  },
};
