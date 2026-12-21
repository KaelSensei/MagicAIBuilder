/**
 * `tts/v1`: the Tabletop Simulator export of {@link EXPORT_DECK_V1}.
 *
 * The content is `tts-v1.json`, which the exporter writes on one line. It was
 * built from the format's description by a separate script, not copied from
 * the exporter. Fields, types and defaults come from the game's own page
 * (https://kb.tabletopsimulator.com/custom-content/save-file-format/, read
 * 2026-12-20). The fixture's deck has no platform facts, so every card shows
 * the plain back and gets an `imageMissing` notice. No person has yet recorded
 * the game's version and the date of a successful import of this content (I-50
 * requirement 1.4): put the JSON file in the game's `Saves/Saved Objects`
 * folder to try it.
 *
 * @module deck/exports/fixtures/tts-v1
 */
import { EXPORT_DECK_V1, type ExportFixture } from "./export-fixture";
import savedObject from "./tts-v1.json";

/** The Tabletop Simulator export contract, version 1. */
export const TTS_EXPORT_V1: ExportFixture = {
  version: "tts/v1",
  target: "tts",
  verifiedImport: null,
  input: EXPORT_DECK_V1,
  expected: {
    content: JSON.stringify(savedObject),
    fileName: "lim_dul_s_vault.json",
    mimeType: "application/json",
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
      { kind: "imageMissing", cardName: "Sidar Kondo of Jamuraa", quantity: 1 },
      {
        kind: "imageMissing",
        cardName: "Vial Smasher the Fierce",
        quantity: 1,
      },
      {
        kind: "imageMissing",
        cardName: "Lurrus of the Dream-Den",
        quantity: 1,
      },
      { kind: "imageMissing", cardName: "Sol Ring", quantity: 1 },
      { kind: "imageMissing", cardName: "Fire // Ice", quantity: 1 },
      {
        kind: "imageMissing",
        cardName: 'Kongming, "Sleeping Dragon"',
        quantity: 1,
      },
      { kind: "imageMissing", cardName: "Plains", quantity: 10 },
    ],
  },
};
