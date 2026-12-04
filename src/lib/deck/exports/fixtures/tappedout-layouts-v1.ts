/**
 * `tappedout/layouts-v1`: the TappedOut export of
 * {@link EXPORT_LAYOUT_DECK_V1}, one card of each layout a name rule maps.
 *
 * Unverified: no person has yet recorded the TappedOut version and the date
 * of a successful import of this content (I-50 requirement 1.4). Every name
 * is Scryfall's full name, TappedOut's unverified rule in
 * `exports/name-rules.ts`.
 *
 * @module deck/exports/fixtures/tappedout-layouts-v1
 */
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";

/** The TappedOut name contract per layout, version 1. */
export const TAPPEDOUT_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "tappedout/layouts-v1",
  target: "tappedout",
  verifiedImport: null,
  input: EXPORT_LAYOUT_DECK_V1,
  context: EXPORT_LAYOUT_CONTEXT_V1,
  expected: {
    content: [
      "1x Esika, God of the Tree // The Prismatic Bridge *CMDR*",
      "1x Fire // Ice",
      "1x Bonecrusher Giant // Stomp",
      "1x Akki Lavarunner // Tok-Tok, Volcano Born",
      "1x Delver of Secrets // Insectile Aberration",
      "1x Bruna, the Fading Light",
    ].join("\n"),
    fileName: "every_layout_tappedout.txt",
    mimeType: "text/plain",
    notices: [],
  },
};
