/**
 * `arena/v1`: the MTG Arena export of {@link EXPORT_DECK_V1}.
 *
 * Unverified: no person has yet recorded the MTG Arena client version and
 * the date of a successful import of this content (I-50 requirement 1.4).
 * Exported with no platform facts, so every card is written by name alone
 * and none gets an Arena or Brawl notice; `export-arena-brawl.test.ts` pins
 * the set codes and those notices.
 *
 * History. Changed in place on 2026-12-04 by I-50 slice 3, as the fixture
 * rule allows for an unverified fixture (`export-fixture.ts`): the export
 * became an Arena Brawl list. Brawl decks have no sideboard
 * (https://magic.wizards.com/en/formats/brawl, read 2026-12-04), so the
 * `Sideboard` section that held `2 Negate` and a second copy of the
 * companion is gone, and Negate gets a `cardDropped` notice. The companion
 * stays under `Companion`. Every other line is unchanged.
 *
 * @module deck/exports/fixtures/arena-v1
 */
import { EXPORT_DECK_V1, type ExportFixture } from "./export-fixture";

/** The MTG Arena export contract, version 1. */
export const ARENA_EXPORT_V1: ExportFixture = {
  version: "arena/v1",
  target: "arena",
  verifiedImport: null,
  input: EXPORT_DECK_V1,
  expected: {
    content: [
      "Companion",
      "1 Lurrus of the Dream-Den",
      "",
      "Commander",
      "1 Sidar Kondo of Jamuraa",
      "1 Vial Smasher the Fierce",
      "",
      "Deck",
      "1 Sol Ring",
      "1 Fire // Ice",
      '1 Kongming, "Sleeping Dragon"',
      "10 Plains",
    ].join("\n"),
    fileName: "lim_dul_s_vault_arena.txt",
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
    ],
  },
};
