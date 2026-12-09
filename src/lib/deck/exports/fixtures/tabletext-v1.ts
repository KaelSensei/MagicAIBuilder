/**
 * `tabletext/v1`: the table text export of {@link EXPORT_DECK_V1}.
 *
 * Checked against TableCommander's import page, not by an import (I-50
 * source 17, https://tablecommander.com/docs/decks/importing, read
 * 2026-12-09): the `Commander`, `Companion` and `Deck` headers it names, the
 * `N Name` lines of its examples and a blank line between sections. The
 * fixture's deck has no platform facts, so no line carries `(SET) NUM` and
 * each card gets a `printingMissing` notice. No person has yet recorded the
 * TableCommander build and the date of a successful import of this content
 * (I-50 requirement 1.4).
 *
 * @module deck/exports/fixtures/tabletext-v1
 */
import { EXPORT_DECK_V1, type ExportFixture } from "./export-fixture";

/** The table text export contract, version 1. */
export const TABLETEXT_EXPORT_V1: ExportFixture = {
  version: "tabletext/v1",
  target: "tabletext",
  verifiedImport: null,
  input: EXPORT_DECK_V1,
  expected: {
    content: [
      "Commander",
      "1 Sidar Kondo of Jamuraa",
      "1 Vial Smasher the Fierce",
      "",
      "Companion",
      "1 Lurrus of the Dream-Den",
      "",
      "Deck",
      "1 Sol Ring",
      "1 Fire // Ice",
      '1 Kongming, "Sleeping Dragon"',
      "10 Plains",
    ].join("\n"),
    fileName: "lim_dul_s_vault_tabletext.txt",
    mimeType: "text/plain",
    notices: [
      {
        kind: "cardDropped",
        cardName: "Negate",
        quantity: 2,
        from: "sideboard",
      },
      {
        kind: "cardDropped",
        cardName: "Counterspell",
        quantity: 1,
        from: "maybeboard",
      },
      {
        kind: "printingMissing",
        cardName: "Sidar Kondo of Jamuraa",
        quantity: 1,
      },
      {
        kind: "printingMissing",
        cardName: "Vial Smasher the Fierce",
        quantity: 1,
      },
      {
        kind: "printingMissing",
        cardName: "Lurrus of the Dream-Den",
        quantity: 1,
      },
      { kind: "printingMissing", cardName: "Sol Ring", quantity: 1 },
      { kind: "printingMissing", cardName: "Fire // Ice", quantity: 1 },
      {
        kind: "printingMissing",
        cardName: 'Kongming, "Sleeping Dragon"',
        quantity: 1,
      },
      { kind: "printingMissing", cardName: "Plains", quantity: 10 },
    ],
  },
};
