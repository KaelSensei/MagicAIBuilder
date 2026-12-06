/**
 * The MTG Arena Brawl export (I-50 slice 3, requirements 2.3 and 3.5): each
 * card line carries Arena's set code and collector number, or neither; the
 * export lists the cards whose printing Arena does not have and the cards not
 * legal in Brawl, and writes no sideboard, as Brawl has none. A card whose set
 * the route could not read gets neither code nor number: its Scryfall set code
 * may not be Arena's.
 *
 * The printings are real, read on Scryfall on 2026-12-04:
 * - Teferi, Hero of Dominaria, DOM 207 (https://scryfall.com/card/dom/207):
 *   on Arena, legal in Brawl; Dominaria's set object gives `arena_code`
 *   `dar` (https://api.scryfall.com/sets/dom);
 * - Nexus of Fate, SPG 122 (https://scryfall.com/card/spg/122): on Arena,
 *   banned in Brawl; Special Guests has no `arena_code`
 *   (https://api.scryfall.com/sets/spg);
 * - Sol Ring, C21 263 (https://scryfall.com/card/c21/263): paper and Magic
 *   Online only, not legal in Brawl.
 */
import { describe, expect, it } from "vitest";
import {
  arenaCoverage,
  exportArena,
  exportContextOf,
  exportDeck,
} from "@/lib/deck/export";
import type { CardPlatformInfo } from "@/lib/scryfall/card-platform";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

const TEFERI_ID = "5d10b752-d9cb-419d-a5c4-d4ee1acb655e";

const TEFERI_ON_ARENA: CardPlatformInfo = aCardPlatformInfo({
  scryfallId: TEFERI_ID,
  setCode: "dom",
  collectorNumber: "207",
  games: ["arena", "paper", "mtgo"],
  platformSetCodes: "read",
  arenaSetCode: "dar",
  brawlLegal: true,
});

const TEFERI = aDeckCard({
  id: "teferi",
  name: "Teferi, Hero of Dominaria",
  scryfallId: TEFERI_ID,
});

const NEXUS_ID = "506dab4a-9b63-4f9f-897f-7bb06fea871f";

const NEXUS_ON_ARENA: CardPlatformInfo = aCardPlatformInfo({
  scryfallId: NEXUS_ID,
  setCode: "spg",
  collectorNumber: "122",
  games: ["paper", "arena", "mtgo"],
  platformSetCodes: "read",
  arenaSetCode: null,
  brawlLegal: false,
});

const NEXUS = aDeckCard({
  id: "nexus",
  name: "Nexus of Fate",
  scryfallId: NEXUS_ID,
});

const SOL_RING_ID = "4cbc6901-6a4a-4d0a-83ea-7eefa3b35021";

/** Commander 2021's set object gives `arena_code` `c21`; Sol Ring's printing is still not on Arena. */
const SOL_RING_OFF_ARENA: CardPlatformInfo = aCardPlatformInfo({
  scryfallId: SOL_RING_ID,
  setCode: "c21",
  collectorNumber: "263",
  games: ["paper", "mtgo"],
  platformSetCodes: "read",
  arenaSetCode: "c21",
  brawlLegal: false,
});

const SOL_RING = aDeckCard({
  id: "sol-ring",
  name: "Sol Ring",
  scryfallId: SOL_RING_ID,
});

const LURRUS_ID = "5ad36fb2-c44e-4085-ba0d-54277841ad3a";

/** Lurrus of the Dream-Den, IKO 226 (https://scryfall.com/card/iko/226): Ikoria's `arena_code` is `iko`. */
const LURRUS_ON_ARENA: CardPlatformInfo = aCardPlatformInfo({
  scryfallId: LURRUS_ID,
  setCode: "iko",
  collectorNumber: "226",
  games: ["arena", "paper", "mtgo"],
  platformSetCodes: "read",
  arenaSetCode: "iko",
  brawlLegal: true,
});

const LURRUS = aDeckCard({
  id: "lurrus",
  name: "Lurrus of the Dream-Den",
  scryfallId: LURRUS_ID,
  category: "companion",
});

/** A partner pair; the second card's printing is a placeholder the context knows nothing about. */
const KYNAIOS = aDeckCard({
  id: "kynaios",
  name: "Kynaios and Tiro of Meletis",
  category: "commander",
});

describe("MTG Arena Brawl export, card lines", () => {
  it("writes a card Arena lists with its set's Arena code and its collector number", () => {
    const deck = aDeck({ cards: [TEFERI] });

    expect(exportArena(deck, exportContextOf([TEFERI_ON_ARENA]))).toBe(
      "Deck\n1 Teferi, Hero of Dominaria (DAR) 207"
    );
  });

  it("writes the Scryfall set code upper-cased when the set has no Arena code", () => {
    const deck = aDeck({ cards: [NEXUS] });

    expect(exportArena(deck, exportContextOf([NEXUS_ON_ARENA]))).toBe(
      "Deck\n1 Nexus of Fate (SPG) 122"
    );
  });

  it.each([
    ["007", "7"],
    ["0", "0"],
    ["100", "100"],
    ["070a", "70a"],
  ])(
    "writes collector number %s as %s, without leading zeros",
    (collectorNumber, written) => {
      const deck = aDeck({ cards: [TEFERI] });
      const context = exportContextOf([
        { ...TEFERI_ON_ARENA, collectorNumber },
      ]);

      expect(exportArena(deck, context)).toBe(
        `Deck\n1 Teferi, Hero of Dominaria (DAR) ${written}`
      );
    }
  );

  it.each<[string, Partial<CardPlatformInfo>]>([
    ["no collector number", { collectorNumber: null }],
    ["no set code at all", { setCode: null, arenaSetCode: null }],
    ["no set read", { arenaSetCode: null, platformSetCodes: "unread" }],
  ])(
    "writes a card Arena lists by its name only when the context has %s",
    (_missing, gap) => {
      const deck = aDeck({ cards: [TEFERI] });
      const context = exportContextOf([{ ...TEFERI_ON_ARENA, ...gap }]);

      expect(exportArena(deck, context)).toBe(
        "Deck\n1 Teferi, Hero of Dominaria"
      );
    }
  );

  it("writes a card whose printing Arena does not list by its name only", () => {
    const deck = aDeck({ cards: [SOL_RING] });

    expect(exportArena(deck, exportContextOf([SOL_RING_OFF_ARENA]))).toBe(
      "Deck\n1 Sol Ring"
    );
  });
});

describe("MTG Arena Brawl export, notices", () => {
  it("lists a card whose printing Arena does not list in a notOnPlatform notice", () => {
    const deck = aDeck({ cards: [SOL_RING] });
    const context = exportContextOf([
      { ...SOL_RING_OFF_ARENA, brawlLegal: null },
    ]);

    expect(exportDeck(deck, "arena", context).notices).toEqual([
      { kind: "notOnPlatform", cardName: "Sol Ring", quantity: 1 },
    ]);
  });

  it("writes a card the context has no facts for by its name only, with no notice", () => {
    const deck = aDeck({
      cards: [TEFERI, aDeckCard({ id: "x", name: "Plains" })],
    });

    const result = exportDeck(deck, "arena", exportContextOf([]));

    expect(result.content).toBe("Deck\n1 Teferi, Hero of Dominaria\n1 Plains");
    expect(result.notices).toEqual([]);
  });

  it("keeps a card not legal in Brawl and lists it in a brawlIllegal notice", () => {
    const deck = aDeck({ cards: [NEXUS] });

    const result = exportDeck(deck, "arena", exportContextOf([NEXUS_ON_ARENA]));

    expect(result.content).toBe("Deck\n1 Nexus of Fate (SPG) 122");
    expect(result.notices).toEqual([
      { kind: "brawlIllegal", cardName: "Nexus of Fate", quantity: 1 },
    ]);
  });

  it("gives no Brawl notice when Scryfall's Brawl legality is unknown", () => {
    const deck = aDeck({ cards: [NEXUS] });
    const context = exportContextOf([{ ...NEXUS_ON_ARENA, brawlLegal: null }]);

    expect(exportDeck(deck, "arena", context).notices).toEqual([]);
  });
});

describe("MTG Arena Brawl export, sections", () => {
  it("writes the commander and partner under Commander, each with its own printing or none", () => {
    const deck = aDeck({ commander: TEFERI, partner: KYNAIOS });

    expect(exportArena(deck, exportContextOf([TEFERI_ON_ARENA]))).toBe(
      "Commander\n1 Teferi, Hero of Dominaria (DAR) 207\n1 Kynaios and Tiro of Meletis\n\nDeck"
    );
  });

  it("writes the companion once, under Companion with its printing, and no Sideboard section", () => {
    const deck = aDeck({
      companion: LURRUS,
      cards: [TEFERI, { ...LURRUS, id: "lurrus-copy", zone: "sideboard" }],
    });
    const context = exportContextOf([TEFERI_ON_ARENA, LURRUS_ON_ARENA]);

    expect(exportArena(deck, context)).toBe(
      "Companion\n1 Lurrus of the Dream-Den (IKO) 226\n\nDeck\n1 Teferi, Hero of Dominaria (DAR) 207"
    );
  });

  it("does not list the companion's sideboard copy as left out, as the export writes it under Companion", () => {
    const deck = aDeck({
      companion: LURRUS,
      cards: [
        { ...LURRUS, id: "lurrus-copy", zone: "sideboard" },
        aDeckCard({ id: "s", name: "Negate", quantity: 2, zone: "sideboard" }),
      ],
    });

    const result = exportDeck(
      deck,
      "arena",
      exportContextOf([LURRUS_ON_ARENA])
    );

    expect(result.content).toBe(
      "Companion\n1 Lurrus of the Dream-Den (IKO) 226\n\nDeck"
    );
    expect(result.notices).toEqual([
      {
        kind: "cardDropped",
        cardName: "Negate",
        quantity: 2,
        from: "sideboard",
      },
    ]);
  });

  it("leaves out the Sideboard and Considering cards, each with a cardDropped notice", () => {
    const deck = aDeck({
      cards: [
        aDeckCard({ id: "s", name: "Negate", quantity: 2, zone: "sideboard" }),
        aDeckCard({ id: "m", name: "Counterspell", zone: "maybeboard" }),
      ],
    });

    const result = exportDeck(deck, "arena", exportContextOf([]));

    expect(result.content).toBe("Deck");
    expect(result.notices).toEqual([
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
    ]);
  });
});

describe("MTG Arena coverage", () => {
  it("counts the copies the export writes, those whose printing Arena lists, and those not checked", () => {
    const deck = aDeck({
      companion: LURRUS,
      commander: TEFERI,
      cards: [
        NEXUS,
        SOL_RING,
        aDeckCard({ id: "plains", name: "Plains", quantity: 10 }),
        aDeckCard({ id: "s", name: "Negate", quantity: 2, zone: "sideboard" }),
        aDeckCard({ id: "m", name: "Counterspell", zone: "maybeboard" }),
      ],
    });
    const context = exportContextOf([
      LURRUS_ON_ARENA,
      TEFERI_ON_ARENA,
      NEXUS_ON_ARENA,
      SOL_RING_OFF_ARENA,
    ]);

    expect(arenaCoverage(deck, context)).toEqual({
      onArena: 3,
      total: 14,
      unchecked: 10,
    });
  });
});
