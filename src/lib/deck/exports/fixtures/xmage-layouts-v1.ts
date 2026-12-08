/**
 * `xmage/layouts-v1`: the XMage `.dck` export of
 * {@link EXPORT_LAYOUT_DECK_V1}, one card of each layout a name rule maps.
 *
 * Checked against XMage's source code, not by an import: the names follow
 * `exports/name-rules.ts`, read in XMage's `CardRepository` (a split card
 * under its full name, every other layout by its front face; I-50 source 12,
 * master 546f424, read 2026-12-06); the meld rule is unverified. No person has
 * yet recorded the XMage version and the date of a successful import of this
 * content (I-50 requirement 1.4). The layouts come from the fixture's export
 * context, as the export dialog reads them; it holds no set code, so each
 * card carries a `[?:N]` bracket numbered by its line and a `printingMissing`
 * notice under the deck's name for it.
 *
 * @module deck/exports/fixtures/xmage-layouts-v1
 */
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";

/** The XMage name contract per layout, version 1. */
export const XMAGE_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "xmage/layouts-v1",
  target: "xmage",
  verifiedImport: null,
  input: EXPORT_LAYOUT_DECK_V1,
  context: EXPORT_LAYOUT_CONTEXT_V1,
  expected: {
    content: [
      "NAME:Every Layout",
      "1 [?:1] Fire // Ice",
      "1 [?:2] Bonecrusher Giant",
      "1 [?:3] Akki Lavarunner",
      "1 [?:4] Delver of Secrets",
      "1 [?:5] Bruna, the Fading Light",
      "SB: 1 [?:6] Esika, God of the Tree",
    ].join("\n"),
    fileName: "every_layout.dck",
    mimeType: "text/plain",
    notices: [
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
      {
        kind: "printingMissing",
        cardName: "Esika, God of the Tree // The Prismatic Bridge",
        quantity: 1,
      },
    ],
  },
};
