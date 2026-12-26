/**
 * The five Foundations Commander decks (set code FDC, released 2026-10-02),
 * Wizards' line for new players.
 *
 * Read once, on 2026-12-25, from MTGJSON; every card name and count then
 * equalled the list on Wizards' own page ({@link FOUNDATIONS_COMMANDER_SOURCE}).
 *
 * @module precon/foundations-commander/lists
 */
import type { PreconVersion } from "@/lib/precon/catalogue";
import { CALLING_ALL_ANGELS } from "./calling-all-angels";
import { KEEN_ENGINEERING } from "./keen-engineering";
import { REIGN_OF_DRAGONS } from "./reign-of-dragons";
import type { SealedLine, SealedList } from "./sealed-list";
import { TRAMPLESAURUS_REX } from "./tramplesaurus-rex";
import { WRETCHED_RANKS } from "./wretched-ranks";

/** Wizards' decklists page, which MTGJSON names as the source of its lists. */
const FOUNDATIONS_COMMANDER_SOURCE =
  "https://magic.wizards.com/en/news/announcements/foundations-commander-decklists";

/** The decks in the order Wizards lists them. */
export const FOUNDATIONS_COMMANDER_LISTS: readonly SealedList[] = [
  CALLING_ALL_ANGELS,
  KEEN_ENGINEERING,
  WRETCHED_RANKS,
  REIGN_OF_DRAGONS,
  TRAMPLESAURUS_REX,
];

/** The five decks as the catalogue's first versions. */
export const FOUNDATIONS_COMMANDER_PRECONS: readonly PreconVersion[] =
  FOUNDATIONS_COMMANDER_LISTS.map(toFirstVersion);

function toFirstVersion(list: SealedList): PreconVersion {
  return {
    id: list.id,
    version: 1,
    setCode: "fdc",
    name: list.name,
    commanderOracleId: list.commanderOracleId,
    releaseDate: "2026-10-02",
    sourceUrl: FOUNDATIONS_COMMANDER_SOURCE,
    sourceReadAt: "2026-12-25",
    cards: [
      { ...printingOf(list.commander), zone: "commander" },
      ...list.main.map((line) => ({
        ...printingOf(line),
        zone: "main" as const,
      })),
    ],
  };
}

function printingOf([scryfallId, quantity]: SealedLine) {
  return { scryfallId, quantity };
}
