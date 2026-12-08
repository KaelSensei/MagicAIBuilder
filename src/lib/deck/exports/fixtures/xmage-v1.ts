/**
 * `xmage/v1`: the XMage `.dck` export of {@link EXPORT_DECK_V1}.
 *
 * Checked against XMage's source code, not by an import: every card line
 * matches `DckDeckImporter`'s line pattern, and the sideboard holds only the
 * commanders and the companion, as `AbstractCommander.validate` requires
 * (I-50 source 12, https://github.com/magefree/mage, master 546f424, read
 * 2026-12-06). No person has yet recorded the XMage version and the date of a
 * successful import of this content (I-50 requirement 1.4). The `v1` deck has
 * no printings, so each card carries a `[?:N]` bracket numbered by its line,
 * XMage finds it by name, and each card line gets a `printingMissing` notice.
 *
 * @module deck/exports/fixtures/xmage-v1
 */
import { EXPORT_DECK_V1, type ExportFixture } from "./export-fixture";

/** The XMage export contract, version 1. */
export const XMAGE_EXPORT_V1: ExportFixture = {
  version: "xmage/v1",
  target: "xmage",
  verifiedImport: null,
  input: EXPORT_DECK_V1,
  expected: {
    content: [
      "NAME:Lim-Dûl's Vault",
      "1 [?:1] Sol Ring",
      "1 [?:2] Fire // Ice",
      '1 [?:3] Kongming, "Sleeping Dragon"',
      "10 [?:4] Plains",
      "SB: 1 [?:5] Sidar Kondo of Jamuraa",
      "SB: 1 [?:6] Vial Smasher the Fierce",
      "SB: 1 [?:7] Lurrus of the Dream-Den",
    ].join("\n"),
    fileName: "lim_dul_s_vault.dck",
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
      { kind: "printingMissing", cardName: "Sol Ring", quantity: 1 },
      { kind: "printingMissing", cardName: "Fire // Ice", quantity: 1 },
      {
        kind: "printingMissing",
        cardName: 'Kongming, "Sleeping Dragon"',
        quantity: 1,
      },
      { kind: "printingMissing", cardName: "Plains", quantity: 10 },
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
    ],
  },
};
