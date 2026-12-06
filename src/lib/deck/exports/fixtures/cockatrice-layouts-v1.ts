/**
 * `cockatrice/layouts-v1`: the Cockatrice `.cod` export of
 * {@link EXPORT_LAYOUT_DECK_V1}, one card of each layout a name rule maps.
 *
 * Checked against Cockatrice's source code, not by an import: the names
 * follow `exports/name-rules.ts`, read in Cockatrice's Oracle importer (split
 * and adventure cards under the joined name, every other layout by its front
 * face; I-50 source 10, master 418ca28, read 2026-12-06), and each card
 * carries its printing's Scryfall id as `uuid`. No person has yet recorded
 * the Cockatrice version and the date of a successful import of this content
 * (I-50 requirement 1.4). The layouts come from the fixture's export context,
 * as the export dialog reads them.
 *
 * @module deck/exports/fixtures/cockatrice-layouts-v1
 */
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";

/** The Cockatrice name contract per layout, version 1. */
export const COCKATRICE_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "cockatrice/layouts-v1",
  target: "cockatrice",
  verifiedImport: null,
  input: EXPORT_LAYOUT_DECK_V1,
  context: EXPORT_LAYOUT_CONTEXT_V1,
  expected: {
    content: [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<cockatrice_deck version="1">',
      "    <deckname>Every Layout</deckname>",
      '    <bannerCard providerId="f6cd7465-9dd0-473c-ac5e-dd9e2f22f5f6">Esika, God of the Tree</bannerCard>',
      "    <comments></comments>",
      '    <zone name="main">',
      '        <card number="1" name="Esika, God of the Tree" uuid="f6cd7465-9dd0-473c-ac5e-dd9e2f22f5f6"/>',
      '        <card number="1" name="Fire // Ice" uuid="18303862-4726-4136-814f-157aa7006579"/>',
      '        <card number="1" name="Bonecrusher Giant // Stomp" uuid="b5b71cd2-de35-451f-b16e-2e3936169407"/>',
      '        <card number="1" name="Akki Lavarunner" uuid="6ee6cd34-c117-4d7e-97d1-8f8464bfaac8"/>',
      '        <card number="1" name="Delver of Secrets" uuid="6904ea20-e504-47da-95a0-08739fdde260"/>',
      '        <card number="1" name="Bruna, the Fading Light" uuid="6fccdb60-5fce-4a6e-a709-b986f9a4b653"/>',
      "    </zone>",
      "</cockatrice_deck>",
    ].join("\n"),
    fileName: "every_layout.cod",
    mimeType: "application/xml",
    notices: [
      {
        kind: "cardMoved",
        cardName: "Esika, God of the Tree // The Prismatic Bridge",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
    ],
  },
};
