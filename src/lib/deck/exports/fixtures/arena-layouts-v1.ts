/**
 * `arena/layouts-v1`: the MTG Arena export of {@link EXPORT_LAYOUT_DECK_V1},
 * one card of each layout a name rule maps.
 *
 * Unverified: no person has yet recorded the MTG Arena client version and
 * the date of a successful import of this content (I-50 requirement 1.4).
 * Every name is Scryfall's full name, Arena's unverified rule in
 * `exports/name-rules.ts`.
 *
 * History. Notices changed in place on 2026-12-04 by I-50 slice 3, as the
 * fixture rule allows for an unverified fixture (`export-fixture.ts`); the
 * content is unchanged. The fixture's context records each printing's layout
 * and no game, so Arena lists none of them as far as the export knows: each
 * card is written by name alone and gets a `notOnPlatform` notice.
 *
 * @module deck/exports/fixtures/arena-layouts-v1
 */
import type { ExportNotice } from "@/lib/deck/export";
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";

/** The MTG Arena name contract per layout, version 1. */
export const ARENA_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "arena/layouts-v1",
  target: "arena",
  verifiedImport: null,
  input: EXPORT_LAYOUT_DECK_V1,
  context: EXPORT_LAYOUT_CONTEXT_V1,
  expected: {
    content: [
      "Commander",
      "1 Esika, God of the Tree // The Prismatic Bridge",
      "",
      "Deck",
      "1 Fire // Ice",
      "1 Bonecrusher Giant // Stomp",
      "1 Akki Lavarunner // Tok-Tok, Volcano Born",
      "1 Delver of Secrets // Insectile Aberration",
      "1 Bruna, the Fading Light",
    ].join("\n"),
    fileName: "every_layout_arena.txt",
    mimeType: "text/plain",
    notices: [
      "Esika, God of the Tree // The Prismatic Bridge",
      "Fire // Ice",
      "Bonecrusher Giant // Stomp",
      "Akki Lavarunner // Tok-Tok, Volcano Born",
      "Delver of Secrets // Insectile Aberration",
      "Bruna, the Fading Light",
    ].map((cardName): ExportNotice => ({
      kind: "notOnPlatform",
      cardName,
      quantity: 1,
    })),
  },
};
