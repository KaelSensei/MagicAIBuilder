/**
 * Test data builder for one printing's platform facts (`CardPlatformInfo`), as
 * `GET /api/cards/platform` answers them (I-50 slice 1) and an export context
 * holds them (I-50 requirement 2.1).
 *
 * Card catalog context. Tests of the route replay recorded Scryfall answers
 * instead (ADR 0005, rule 4): this builder is for code that receives facts
 * the route already built, such as the exporters and the export dialog.
 *
 * @module test/builders/platform
 */
import type { CardPlatformInfo } from "@/lib/scryfall/card-platform";

/**
 * A printing Scryfall knows nothing more about than its id and layout:
 *
 * - `scryfallId` "00000000-0000-4000-8000-000000000001", the id `aScryfallCard` gives, a
 *   well-formed UUID as the route requires;
 * - `layout` "normal", a card with one name;
 * - no set, collector number, game, platform id, artist, picture, Brawl legality or related card
 *   (no token, game helper or meld result);
 * - platform set codes `unread`, as the route answers a printing with no set: a test of a printing
 *   whose set was read gives `platformSetCodes: "read"` with its codes.
 *
 * Give the `scryfallId` of the deck card the test exports, and the `layout` Scryfall gives that
 * printing.
 *
 * @param overrides - the fields this test cares about; they win over the defaults
 * @returns a new value each call
 */
export function aCardPlatformInfo(
  overrides: Partial<CardPlatformInfo> = {}
): CardPlatformInfo {
  return {
    kind: "known",
    scryfallId: "00000000-0000-4000-8000-000000000001",
    oracleId: null,
    setCode: null,
    collectorNumber: null,
    games: [],
    arenaId: null,
    mtgoId: null,
    platformSetCodes: "unread",
    arenaSetCode: null,
    mtgoSetCode: null,
    brawlLegal: null,
    artist: null,
    layout: "normal",
    pictures: [],
    related: [],
    ...overrides,
  };
}
