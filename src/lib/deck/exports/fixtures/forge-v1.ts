/**
 * `forge/v1`: the Forge `.dck` export of {@link EXPORT_DECK_V1}.
 *
 * Checked against Forge's source code, not by an import (I-50 source 13,
 * https://github.com/Card-Forge/forge, master ef8103c, read 2026-12-06):
 * `DeckSerializer.readDeckMetadata` finds `[metadata]` and its `Name=`,
 * `DeckSection.smartValueOf` reads `[Commander]`, `[Main]` and `[Sideboard]`,
 * `CardPool.processCardList` reads each `N Name` line, and
 * `Player.assignCompanion` finds the companion in the sideboard. No person
 * has yet recorded the Forge version and the date of a successful import of
 * this content (I-50 requirement 1.4).
 *
 * @module deck/exports/fixtures/forge-v1
 */
import { EXPORT_DECK_V1, type ExportFixture } from "./export-fixture";

/** The Forge export contract, version 1. */
export const FORGE_EXPORT_V1: ExportFixture = {
  version: "forge/v1",
  target: "forge",
  verifiedImport: null,
  input: EXPORT_DECK_V1,
  expected: {
    content: [
      "[metadata]",
      "Name=Lim-Dûl's Vault",
      "[Commander]",
      "1 Sidar Kondo of Jamuraa",
      "1 Vial Smasher the Fierce",
      "[Main]",
      "1 Sol Ring",
      "1 Fire // Ice",
      '1 Kongming, "Sleeping Dragon"',
      "10 Plains",
      "[Sideboard]",
      "1 Lurrus of the Dream-Den",
      "2 Negate",
    ].join("\n"),
    fileName: "lim_dul_s_vault_forge.dck",
    mimeType: "text/plain",
    notices: [
      {
        kind: "cardDropped",
        cardName: "Counterspell",
        quantity: 1,
        from: "maybeboard",
      },
    ],
  },
};
