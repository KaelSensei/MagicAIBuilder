/**
 * `moxfield/layouts-v1`: the Moxfield export of
 * {@link EXPORT_LAYOUT_DECK_V1}, one card of each layout a name rule maps.
 *
 * Unverified: no person has yet recorded the Moxfield version and the date
 * of a successful import of this content (I-50 requirement 1.4). Every name
 * is Scryfall's full name, Moxfield's unverified rule in
 * `exports/name-rules.ts`.
 *
 * @module deck/exports/fixtures/moxfield-layouts-v1
 */
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";

/** The Moxfield name contract per layout, version 1. */
export const MOXFIELD_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "moxfield/layouts-v1",
  target: "moxfield",
  verifiedImport: null,
  input: EXPORT_LAYOUT_DECK_V1,
  context: EXPORT_LAYOUT_CONTEXT_V1,
  expected: {
    content: [
      "// Commander",
      "1 Esika, God of the Tree // The Prismatic Bridge",
      "",
      "// Deck",
      "1 Fire // Ice",
      "1 Bonecrusher Giant // Stomp",
      "1 Akki Lavarunner // Tok-Tok, Volcano Born",
      "1 Delver of Secrets // Insectile Aberration",
      "1 Bruna, the Fading Light",
    ].join("\n"),
    fileName: "every_layout_moxfield.txt",
    mimeType: "text/plain",
    notices: [],
  },
};
