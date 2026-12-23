/**
 * The sideboard of the MTG Arena export, by format (I-50 requirement 1.3).
 *
 * A constructed deck may have one (CR 100.4a), so its file lists it under Arena's `Sideboard`
 * heading, after the deck. Commander, Brawl and Oathbreaker decks have none, so theirs leaves the
 * cards out and says so. The layout is the one Arena itself exported on
 * https://mtgazone.com/importing-decklists-with-companions-and-lurrus-of-the-dream-den/ (read
 * 2026-12-23): the companion stands under `Companion` and again in the `Sideboard`, one copy in all.
 */
import { describe, expect, it } from "vitest";
import {
  arenaCoverage,
  exportContextOf,
  exportDeck,
  NO_EXPORT_CONTEXT,
} from "@/lib/deck/export";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";
import { ALL_FORMATS, FORMAT_CONFIG } from "./formats";
import { parseTextDecklist } from "./import";

const PLAINS = aDeckCard({ id: "plains", name: "Plains", quantity: 20 });
const NEGATE = aDeckCard({
  id: "negate",
  name: "Negate",
  quantity: 3,
  zone: "sideboard",
  scryfallId: "negate-m20",
});
const COUNTERSPELL = aDeckCard({
  id: "counterspell",
  name: "Counterspell",
  zone: "maybeboard",
});
const LURRUS = aDeckCard({
  id: "lurrus",
  name: "Lurrus of the Dream-Den",
  category: "companion",
});

const CONSTRUCTED = ALL_FORMATS.filter(
  (format) => !FORMAT_CONFIG[format].hasCommander
);
const WITH_COMMANDER = ALL_FORMATS.filter(
  (format) => FORMAT_CONFIG[format].hasCommander
);

/** Lurrus in the sideboard, as a deck built elsewhere may hold its companion. */
function lurrusInSideboard(quantity: number) {
  return aDeckCard({
    ...LURRUS,
    id: "lurrus-sideboard",
    zone: "sideboard",
    quantity,
  });
}

describe("the sideboard of the MTG Arena export", () => {
  it.each(CONSTRUCTED)(
    "follows the deck in %s, and none is left out",
    (format) => {
      const { content, notices } = exportDeck(
        aDeck({ format, cards: [NEGATE, PLAINS] }),
        "arena",
        NO_EXPORT_CONTEXT
      );

      expect(content).toBe("Deck\n20 Plains\n\nSideboard\n3 Negate");
      expect(notices).toEqual([]);
    }
  );

  it.each(WITH_COMMANDER)("stays out in %s, with a notice", (format) => {
    const { content, notices } = exportDeck(
      aDeck({ format, cards: [NEGATE, PLAINS] }),
      "arena",
      NO_EXPORT_CONTEXT
    );

    expect(content).toBe("Deck\n20 Plains");
    expect(notices).toEqual([
      {
        kind: "cardDropped",
        cardName: "Negate",
        quantity: 3,
        from: "sideboard",
      },
    ]);
  });

  it("has no heading when the deck has no sideboard card, and never holds a Considering card", () => {
    const { content, notices } = exportDeck(
      aDeck({ format: "modern", cards: [PLAINS, COUNTERSPELL] }),
      "arena",
      NO_EXPORT_CONTEXT
    );

    expect(content).toBe("Deck\n20 Plains");
    expect(notices).toEqual([
      {
        kind: "cardDropped",
        cardName: "Counterspell",
        quantity: 1,
        from: "maybeboard",
      },
    ]);
  });

  it.each([
    [
      "is not in the sideboard yet",
      [NEGATE],
      "1 Lurrus of the Dream-Den\n3 Negate",
    ],
    [
      "is already in the sideboard",
      [NEGATE, lurrusInSideboard(1)],
      "3 Negate\n1 Lurrus of the Dream-Den",
    ],
  ])(
    "repeats the companion, as Arena does, when it %s",
    (_where, sideboard, lines) => {
      const { content } = exportDeck(
        aDeck({
          format: "pioneer",
          companion: LURRUS,
          cards: [PLAINS, ...sideboard],
        }),
        "arena",
        NO_EXPORT_CONTEXT
      );

      expect(content).toBe(
        `Companion\n1 Lurrus of the Dream-Den\n\nDeck\n20 Plains\n\nSideboard\n${lines}`
      );
    }
  );

  it.each([
    ["one copy", 1, 24],
    ["two copies", 2, 25],
  ])(
    "counts the companion once in the coverage with %s of it in the sideboard",
    (_copies, quantity, total) => {
      const deck = aDeck({
        format: "pioneer",
        companion: LURRUS,
        cards: [PLAINS, NEGATE, lurrusInSideboard(quantity)],
      });

      expect(arenaCoverage(deck, NO_EXPORT_CONTEXT).total).toBe(total);
    }
  );

  it("writes Arena's set code and number, and says once that a companion's printing is not on Arena", () => {
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: "negate-m20",
        setCode: "m20",
        collectorNumber: "69",
        games: ["arena", "paper"],
        platformSetCodes: "read",
        arenaSetCode: "m20",
      }),
      aCardPlatformInfo({ scryfallId: "lurrus-paper", games: ["paper"] }),
    ]);
    const { content, notices } = exportDeck(
      aDeck({
        format: "pioneer",
        companion: { ...LURRUS, scryfallId: "lurrus-paper" },
        cards: [PLAINS, NEGATE],
      }),
      "arena",
      context
    );

    expect(content).toContain(
      "Sideboard\n1 Lurrus of the Dream-Den\n3 Negate (M20) 69"
    );
    expect(notices).toEqual([
      {
        kind: "notOnPlatform",
        cardName: "Lurrus of the Dream-Den",
        quantity: 1,
      },
    ]);
  });

  it("does not judge a constructed deck by Brawl's legality", () => {
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: "negate-m20",
        games: ["arena"],
        brawlLegal: false,
      }),
    ]);
    const noticesIn = (format: "modern" | "brawl") =>
      exportDeck(
        aDeck({ format, cards: [{ ...NEGATE, zone: "main" }] }),
        "arena",
        context
      ).notices.map(({ kind }) => kind);

    expect(noticesIn("modern")).toEqual([]);
    expect(noticesIn("brawl")).toEqual(["brawlIllegal"]);
  });

  it("comes back in the sideboard through the app's own importer", () => {
    const { content } = exportDeck(
      aDeck({ format: "modern", cards: [PLAINS, NEGATE] }),
      "arena",
      NO_EXPORT_CONTEXT
    );

    expect(parseTextDecklist(content).cards).toMatchObject([
      { name: "Plains", quantity: 20 },
      { name: "Negate", quantity: 3, zone: "sideboard" },
    ]);
  });
});
