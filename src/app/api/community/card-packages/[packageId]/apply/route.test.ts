import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDeckFindFirst, mockPackageFindFirst, mockCreateMany, mockDeckUpdate, mockRequireAuth, mockGetCardCollection } =
  vi.hoisted(() => ({
    mockDeckFindFirst: vi.fn(),
    mockPackageFindFirst: vi.fn(),
    mockCreateMany: vi.fn(),
    mockDeckUpdate: vi.fn(),
    mockRequireAuth: vi.fn(),
    mockGetCardCollection: vi.fn(),
  }));

vi.mock(import("@/lib/auth/helpers"), () => ({ requireAuth: mockRequireAuth }));
vi.mock(import("@/lib/scryfall/client"), () => ({ getCardCollection: mockGetCardCollection }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { privateDeckTransaction } = await import("@/test/no-search-row");
  return stubPrisma(await importOriginal(), {
    deck: { findFirst: mockDeckFindFirst },
    cardPackage: { findFirst: mockPackageFindFirst },
    // A player who saved no printing rule.
    printingPin: { findMany: async () => [] },
    printingPreference: { findUnique: async () => null },
    deckPrintingRule: { findFirst: async () => null },
    $transaction: privateDeckTransaction({
      deck: { update: mockDeckUpdate },
      deckCard: { createMany: mockCreateMany },
    }),
  });
});

import { POST } from "./route";
import { SHATTERSKULL_SMASHING } from "@/lib/deck/fixtures/land-shape-cards";
import type { ScryfallCard } from "@/lib/scryfall/types";

const RIFT_ID = "dfb7c4b9-f2f4-4d4e-baf2-86551c8150fe";

/** A Game Changer, with the fields Scryfall gave it on 2026-12-20, trimmed to what a row keeps. */
const CYCLONIC_RIFT: ScryfallCard = {
  id: RIFT_ID,
  name: "Cyclonic Rift",
  layout: "normal",
  mana_cost: "{1}{U}",
  cmc: 2,
  type_line: "Instant",
  oracle_text:
    "Return target nonland permanent you don't control to its owner's hand.\nOverload {6}{U} (You may cast this spell for its overload cost. If you do, change \"target\" in its text to \"each.\")",
  color_identity: ["U"],
  game_changer: true,
  prices: { usd: "38.81", eur: "33.10" },
  legalities: { commander: "legal" },
  image_uris: {
    grid: `https://cards.scryfall.io/grid/front/d/f/${RIFT_ID}.webp?1783913339`,
    art: `https://cards.scryfall.io/art/front/d/f/${RIFT_ID}.webp?1783913339`,
  },
};

/** Banned in Commander and legal in Modern, as Scryfall gave it on 2026-12-20. */
const PRIMEVAL_TITAN: ScryfallCard = {
  id: "6d5537da-112e-4679-a113-b5d7ce32a66b",
  name: "Primeval Titan",
  layout: "normal",
  mana_cost: "{4}{G}{G}",
  cmc: 6,
  type_line: "Creature — Giant",
  oracle_text:
    "Trample\nWhenever this creature enters or attacks, you may search your library for up to two land cards, put them onto the battlefield tapped, then shuffle.",
  color_identity: ["G"],
  power: "6",
  toughness: "6",
  game_changer: false,
  prices: { usd: "11.87", eur: "9.95" },
  legalities: { commander: "banned", modern: "legal" },
  image_uris: {
    grid: "https://cards.scryfall.io/grid/front/6/d/6d5537da-112e-4679-a113-b5d7ce32a66b.webp?1783935516",
    art: "https://cards.scryfall.io/art/front/6/d/6d5537da-112e-4679-a113-b5d7ce32a66b.webp?1783935516",
  },
};

const ADRIX_AND_NEV = {
  name: "Adrix and Nev, Twincasters",
  mana_cost: "{2}{G}{U}",
  cmc: 4,
  type_line: "Legendary Creature — Merfolk Wizard",
  oracle_text: "Ward {2}\nIf one or more tokens would be created under your control, twice that many of those tokens are created instead.",
  power: "2",
  toughness: "2",
};

/**
 * A reversible printing (Secret Lair Drop), with the fields Scryfall gave it on 2026-12-20: the
 * card's own type line, mana value and cost are missing, and each side has them.
 */
const REVERSIBLE_ADRIX_AND_NEV = {
  id: "6adadbc9-4a08-4c1d-adf7-edee73799d9e",
  name: "Adrix and Nev, Twincasters // Adrix and Nev, Twincasters",
  layout: "reversible_card",
  color_identity: ["G", "U"],
  prices: { usd: "11.02" },
  legalities: { commander: "legal" },
  card_faces: [ADRIX_AND_NEV, ADRIX_AND_NEV],
};

const context = { params: Promise.resolve({ packageId: "package-1" }) };
const request = () =>
  new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify({ deckId: "deck-1", acceptedScryfallIds: ["ready", "blocked"] }),
  });

describe("POST /api/community/card-packages/[packageId]/apply", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue({ session: { user: { id: "user-1" } } });
    mockDeckFindFirst.mockResolvedValue({ format: "commander", cards: [
      { name: "Blue Commander", quantity: 1, isCommander: true, isPartner: false, typeLine: "Legendary Creature", colorIdentity: ["U"] },
    ] });
    mockPackageFindFirst.mockResolvedValue({ cards: [
      { scryfallId: "ready", name: "Island", quantity: 2, colorIdentity: ["U"], isBanned: false, isBasicLand: true, imageUri: "island.jpg" },
      { scryfallId: "blocked", name: "Red Spell", quantity: 1, colorIdentity: ["R"], isBanned: false, isBasicLand: false, imageUri: "red.jpg" },
    ] });
    mockCreateMany.mockResolvedValue({ count: 1 });
    mockDeckUpdate.mockResolvedValue({ id: "deck-1" });
    mockGetCardCollection.mockImplementation(async (identifiers: readonly { id: string }[]) => ({
      data: identifiers.map(({ id }) => id === "ready"
        ? { id, name: "Island", color_identity: ["U"], type_line: "Basic Land — Island", legalities: { commander: "legal" }, image_uris: { normal: "https://cards.scryfall.io/island.jpg" } }
        : { id, name: "Red Spell", color_identity: ["R"], type_line: "Sorcery", legalities: { commander: "legal" }, image_uris: {} }),
      not_found: [],
    }));
  });

  it("adds only explicitly accepted cards that remain legal", async () => {
    const response = await POST(request(), context);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ addedCount: 1, blockedCount: 1 });
    expect(mockCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      deckId: "deck-1", scryfallId: "ready", name: "Island", quantity: 2,
    })] });
  });

  it("does not apply a blocked row sharing an identifier with a ready row", async () => {
    const card = { scryfallId: "ready", name: "Blue Spell", quantity: 1, colorIdentity: ["U"], isBanned: false, isBasicLand: false };
    mockPackageFindFirst.mockResolvedValue({ cards: [card, { ...card, quantity: 2 }] });
    mockGetCardCollection.mockResolvedValue({ data: [{
      id: "ready", name: "Blue Spell", color_identity: ["U"], type_line: "Instant",
      legalities: { commander: "legal" }, image_uris: {},
    }], not_found: [] });

    const response = await POST(request(), context);

    expect(await response.json()).toEqual({ addedCount: 1, blockedCount: 1 });
    expect(mockCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      scryfallId: "ready", name: "Blue Spell", quantity: 1,
    })] });
  });

  it("does not write when every accepted card is blocked", async () => {
    const blockedOnly = new Request("http://localhost", {
      method: "POST",
      body: JSON.stringify({ deckId: "deck-1", acceptedScryfallIds: ["blocked"] }),
    });

    const response = await POST(blockedOnly, context);
    expect(await response.json()).toEqual({ addedCount: 0, blockedCount: 1 });
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  // I-01: another tab that read the deck before the apply must be refused
  // (409) on its next card write, as after any other card write.
  it("moves the deck to its next version with the cards it adds", async () => {
    const response = await POST(request(), context);

    expect(response.status).toBe(200);
    expect(mockDeckUpdate).toHaveBeenCalledWith({
      where: { id: "deck-1" },
      data: { version: { increment: 1 }, updatedAt: expect.any(Date) },
    });
  });

  it("leaves the deck's version alone when it adds no card", async () => {
    const blockedOnly = new Request("http://localhost", {
      method: "POST",
      body: JSON.stringify({ deckId: "deck-1", acceptedScryfallIds: ["blocked"] }),
    });

    const response = await POST(blockedOnly, context);

    expect(await response.json()).toEqual({ addedCount: 0, blockedCount: 1 });
    expect(mockDeckUpdate).not.toHaveBeenCalled();
  });

  it("does not write a package card that Scryfall cannot verify", async () => {
    mockGetCardCollection.mockResolvedValue({ data: [], not_found: [{ id: "ready" }] });
    const response = await POST(request(), context);
    expect(response.status).toBe(500);
    expect(mockCreateMany).not.toHaveBeenCalled();
  });

  // CR 903.5e: Seluma admits Angels of any identity. The deck reads the stored
  // row's type line, so the row keeps Scryfall's, or the Angel is reported later.
  it("adds an off-colour Angel to a Seluma deck with its type line and mana value", async () => {
    mockDeckFindFirst.mockResolvedValue({ format: "commander", cards: [
      { name: "Seluma, Light of Aysen", quantity: 1, isCommander: true, isPartner: false, typeLine: "Legendary Creature — Angel", colorIdentity: ["W", "B"] },
    ] });
    mockPackageFindFirst.mockResolvedValue({ cards: [
      { scryfallId: "ready", name: "Sigarda, Host of Herons", quantity: 1, colorIdentity: ["G", "W"], isBanned: false, isBasicLand: false, imageUri: "sigarda.jpg" },
    ] });
    mockGetCardCollection.mockResolvedValue({ data: [
      { id: "ready", name: "Sigarda, Host of Herons", cmc: 5, color_identity: ["G", "W"], type_line: "Legendary Creature — Angel", legalities: { commander: "legal" }, image_uris: {} },
    ], not_found: [] });

    const response = await POST(request(), context);

    expect(await response.json()).toEqual({ addedCount: 1, blockedCount: 0 });
    expect(mockCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      name: "Sigarda, Host of Herons", typeLine: "Legendary Creature — Angel", cmc: 5,
    })] });
  });

  describe("what the row keeps of the card, as when it is added in the builder", () => {
    const packageOf = (card: { readonly id: string; readonly name: string }) => ({
      cards: [{ scryfallId: card.id, name: card.name, quantity: 1, colorIdentity: [], isBanned: false, isBasicLand: false }],
    });
    const acceptOnly = (id: string) =>
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ deckId: "deck-1", acceptedScryfallIds: [id] }),
      });

    it("keeps its cost, text, prices, art and category, and its Game Changer mark", async () => {
      mockPackageFindFirst.mockResolvedValue(packageOf(CYCLONIC_RIFT));
      mockGetCardCollection.mockResolvedValue({ data: [CYCLONIC_RIFT], not_found: [] });

      await POST(acceptOnly(CYCLONIC_RIFT.id), context);

      expect(mockCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
        manaCost: "{1}{U}",
        oracleText: expect.stringContaining("Overload {6}{U}"),
        price: 38.81,
        priceEur: 33.1,
        artCropUri: `https://cards.scryfall.io/art/front/d/f/${RIFT_ID}.webp?1783913339`,
        category: "removal",
        isGameChanger: true,
        isBanned: false,
      })] });
    });

    it("saves every field, with the deck format's ban and not Commander's", async () => {
      mockDeckFindFirst.mockResolvedValue({ format: "modern", cards: [] });
      mockPackageFindFirst.mockResolvedValue({
        cards: [{ ...packageOf(PRIMEVAL_TITAN).cards[0], quantity: 4 }],
      });
      mockGetCardCollection.mockResolvedValue({ data: [PRIMEVAL_TITAN], not_found: [] });

      await POST(acceptOnly(PRIMEVAL_TITAN.id), context);

      expect(mockCreateMany).toHaveBeenCalledWith({ data: [{
        deckId: "deck-1",
        scryfallId: PRIMEVAL_TITAN.id,
        name: "Primeval Titan",
        manaCost: "{4}{G}{G}",
        cmc: 6,
        typeLine: "Creature — Giant",
        oracleText: PRIMEVAL_TITAN.oracle_text,
        power: "6",
        toughness: "6",
        colorIdentity: ["G"],
        isGameChanger: false,
        isBanned: false,
        price: 11.87,
        priceEur: 9.95,
        imageUri: PRIMEVAL_TITAN.image_uris?.grid,
        artCropUri: PRIMEVAL_TITAN.image_uris?.art,
        category: "creature",
        quantity: 4,
        isCommander: false,
        isPartner: false,
        zone: "main",
        printingSource: "source",
      }] });
    });

    it("adds a reversible printing with the type, cost and mana value its sides have", async () => {
      mockDeckFindFirst.mockResolvedValue({ format: "commander", cards: [
        { name: "Simic Commander", quantity: 1, isCommander: true, isPartner: false, typeLine: "Legendary Creature", colorIdentity: ["G", "U"] },
      ] });
      mockPackageFindFirst.mockResolvedValue(packageOf(REVERSIBLE_ADRIX_AND_NEV));
      mockGetCardCollection.mockResolvedValue({ data: [REVERSIBLE_ADRIX_AND_NEV], not_found: [] });

      const response = await POST(acceptOnly(REVERSIBLE_ADRIX_AND_NEV.id), context);

      expect(response.status).toBe(200);
      expect(mockCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
        typeLine: "Legendary Creature — Merfolk Wizard",
        manaCost: "{2}{G}{U}",
        cmc: 4,
        power: "2",
      })] });
    });

    it("keeps the text of both faces of a double-faced card, and its front's cost", async () => {
      mockDeckFindFirst.mockResolvedValue({ format: "commander", cards: [
        { name: "Red Commander", quantity: 1, isCommander: true, isPartner: false, typeLine: "Legendary Creature", colorIdentity: ["R"] },
      ] });
      mockPackageFindFirst.mockResolvedValue(packageOf(SHATTERSKULL_SMASHING));
      mockGetCardCollection.mockResolvedValue({ data: [{ ...SHATTERSKULL_SMASHING, legalities: { commander: "legal" } }], not_found: [] });

      await POST(acceptOnly(SHATTERSKULL_SMASHING.id), context);

      expect(mockCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
        manaCost: "{X}{R}{R}",
        oracleText: expect.stringMatching(/^Shatterskull Smashing deals .+ \/\/ As this land enters, /),
      })] });
    });
  });

  // Considering is not part of the deck: the package's copy counts against the
  // main deck, the sideboard and the command zone only (CR 903.5b).
  it("adds a Sol Ring to the main deck when the deck only holds one in Considering", async () => {
    mockDeckFindFirst.mockResolvedValue({ format: "commander", cards: [
      { name: "Blue Commander", quantity: 1, isCommander: true, isPartner: false, typeLine: "Legendary Creature", colorIdentity: ["U"], zone: "main", category: "commander" },
      { name: "Sol Ring", quantity: 1, isCommander: false, isPartner: false, typeLine: "Artifact", colorIdentity: [], zone: "maybeboard", category: "artifact" },
    ] });
    mockPackageFindFirst.mockResolvedValue({ cards: [
      { scryfallId: "ready", name: "Sol Ring", quantity: 1, colorIdentity: [], isBanned: false, isBasicLand: false, imageUri: "ring.jpg" },
    ] });
    mockGetCardCollection.mockResolvedValue({ data: [
      { id: "ready", name: "Sol Ring", cmc: 1, color_identity: [], type_line: "Artifact", legalities: { commander: "legal" }, image_uris: {} },
    ], not_found: [] });

    const response = await POST(request(), context);

    expect(await response.json()).toEqual({ addedCount: 1, blockedCount: 0 });
    expect(mockCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      name: "Sol Ring", quantity: 1, zone: "main",
    })] });
  });

  it("refuses a deck whose stored format this build does not support", async () => {
    mockDeckFindFirst.mockResolvedValue({ format: "historic", cards: [] });
    const response = await POST(request(), context);
    expect(response.status).toBe(422);
    expect(mockPackageFindFirst).not.toHaveBeenCalled();
    expect(mockCreateMany).not.toHaveBeenCalled();
  });
});
