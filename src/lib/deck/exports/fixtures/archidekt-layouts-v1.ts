/**
 * `archidekt/layouts-v1`: the Archidekt export of
 * {@link EXPORT_LAYOUT_DECK_V1}, one card of each layout a name rule maps.
 *
 * Unverified: no person has yet recorded the Archidekt version and the date
 * of a successful import of this content (I-50 requirement 1.4). Every name
 * is Scryfall's full name, Archidekt's unverified rule in
 * `exports/name-rules.ts`.
 *
 * @module deck/exports/fixtures/archidekt-layouts-v1
 */
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";

/** The Archidekt name contract per layout, version 1. */
export const ARCHIDEKT_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "archidekt/layouts-v1",
  target: "archidekt",
  verifiedImport: null,
  input: EXPORT_LAYOUT_DECK_V1,
  context: EXPORT_LAYOUT_CONTEXT_V1,
  expected: {
    content: [
      "Commander (1)",
      "1x Esika, God of the Tree // The Prismatic Bridge [Commander{top}]",
      "",
      "Mainboard (5)",
      "1x Fire // Ice [Instant]",
      "1x Bonecrusher Giant // Stomp [Creature]",
      "1x Akki Lavarunner // Tok-Tok, Volcano Born [Creature]",
      "1x Delver of Secrets // Insectile Aberration [Creature]",
      "1x Bruna, the Fading Light [Creature]",
    ].join("\n"),
    fileName: "every_layout_archidekt.txt",
    mimeType: "text/plain",
    notices: [],
  },
};
