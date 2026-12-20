/**
 * `tts/layouts-v1`: the Tabletop Simulator export of
 * {@link EXPORT_LAYOUT_DECK_V1}, one card of each layout a name rule maps.
 *
 * The export context holds each printing's pictures as Scryfall gave them on
 * 2026-12-20 (the pages `export-fixture.ts` names): two for the transforming
 * and the modal double-faced card, which become a second state; one for the
 * split, adventure, flip and meld cards. The content is `tts-layouts-v1.json`,
 * built as `tts-v1.ts` says. No person has yet recorded the game's version and
 * the date of a successful import of this content (I-50 requirement 1.4).
 *
 * @module deck/exports/fixtures/tts-layouts-v1
 */
import { exportContextOf } from "@/lib/deck/export";
import type { CardPicture } from "@/lib/scryfall/card-pictures";
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
  type LayoutExportFixture,
} from "./export-fixture";
import savedObject from "./tts-layouts-v1.json";

const IMAGES = "https://cards.scryfall.io/normal";

/** Each printing's pictures, by Scryfall id. */
const PICTURES: Readonly<Record<string, readonly CardPicture[]>> = {
  "f6cd7465-9dd0-473c-ac5e-dd9e2f22f5f6": [
    {
      imageUrl: `${IMAGES}/front/f/6/f6cd7465-9dd0-473c-ac5e-dd9e2f22f5f6.jpg?1783928221`,
      artist: "Johannes Voss",
    },
    {
      imageUrl: `${IMAGES}/back/f/6/f6cd7465-9dd0-473c-ac5e-dd9e2f22f5f6.jpg?1783928221`,
      artist: "Johannes Voss",
    },
  ],
  "18303862-4726-4136-814f-157aa7006579": [
    {
      imageUrl: `${IMAGES}/front/1/8/18303862-4726-4136-814f-157aa7006579.jpg?1783918420`,
      artist: "David Martin & Franz Vohwinkel",
    },
  ],
  "b5b71cd2-de35-451f-b16e-2e3936169407": [
    {
      imageUrl: `${IMAGES}/front/b/5/b5b71cd2-de35-451f-b16e-2e3936169407.jpg?1783922435`,
      artist: "Victor Adame Minguez",
    },
  ],
  "6ee6cd34-c117-4d7e-97d1-8f8464bfaac8": [
    {
      imageUrl: `${IMAGES}/front/6/e/6ee6cd34-c117-4d7e-97d1-8f8464bfaac8.jpg?1783944304`,
      artist: "Matt Cavotta",
    },
  ],
  "6904ea20-e504-47da-95a0-08739fdde260": [
    {
      imageUrl: `${IMAGES}/front/6/9/6904ea20-e504-47da-95a0-08739fdde260.jpg?1783908173`,
      artist: "Nils Hamm",
    },
    {
      imageUrl: `${IMAGES}/back/6/9/6904ea20-e504-47da-95a0-08739fdde260.jpg?1783908173`,
      artist: "Nils Hamm",
    },
  ],
  "6fccdb60-5fce-4a6e-a709-b986f9a4b653": [
    {
      imageUrl: `${IMAGES}/front/6/f/6fccdb60-5fce-4a6e-a709-b986f9a4b653.jpg?1783908189`,
      artist: "Clint Cearley",
    },
  ],
};

/** The Tabletop Simulator name and picture contract per layout, version 1. */
export const TTS_LAYOUTS_EXPORT_V1: LayoutExportFixture = {
  version: "tts/layouts-v1",
  target: "tts",
  verifiedImport: null,
  input: EXPORT_LAYOUT_DECK_V1,
  context: exportContextOf(
    [...EXPORT_LAYOUT_CONTEXT_V1.platforms.values()].map((facts) => ({
      ...facts,
      pictures: PICTURES[facts.scryfallId] ?? [],
    }))
  ),
  expected: {
    content: JSON.stringify(savedObject),
    fileName: "every_layout.json",
    mimeType: "application/json",
    notices: [],
  },
};
