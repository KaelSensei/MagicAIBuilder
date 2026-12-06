/**
 * `forge/layouts-v1`: the Forge `.dck` export of
 * {@link EXPORT_LAYOUT_DECK_V1}, one card of each layout a name rule maps.
 *
 * Checked against Forge's source code, not by an import: the names follow
 * `exports/name-rules.ts`, read in Forge's `CardRules.getName`,
 * `CardSplitType` and `CardDb.addCard`, and in the card scripts of
 * `forge-gui/res/cardsfolder` (a split card under its full name, every other
 * layout by its front face; I-50 source 13, master ef8103c, read
 * 2026-12-06). No person has yet recorded the Forge version and the date of
 * a successful import of this content (I-50 requirement 1.4). The layouts
 * come from the fixture's export context, as the export dialog reads them.
 *
 * @module deck/exports/fixtures/forge-layouts-v1
 */
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";

/** The Forge name contract per layout, version 1. */
export const FORGE_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "forge/layouts-v1",
  target: "forge",
  verifiedImport: null,
  input: EXPORT_LAYOUT_DECK_V1,
  context: EXPORT_LAYOUT_CONTEXT_V1,
  expected: {
    content: [
      "[metadata]",
      "Name=Every Layout",
      "[Commander]",
      "1 Esika, God of the Tree",
      "[Main]",
      "1 Fire // Ice",
      "1 Bonecrusher Giant",
      "1 Akki Lavarunner",
      "1 Delver of Secrets",
      "1 Bruna, the Fading Light",
    ].join("\n"),
    fileName: "every_layout_forge.dck",
    mimeType: "text/plain",
    notices: [],
  },
};
