/**
 * Tests for store actions not yet covered:
 * forceSave, promoteToCommander, swapCardPrinting,
 * and error paths in moveToMaybeboard / moveToDeck.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AddToast } from "@/test/toast-recorder";
import { recordedToasts } from "@/test/toast-text";

const toastAdd = vi.hoisted(() => vi.fn<AddToast>());

vi.mock(import("@/lib/scryfall/types"), () => ({
  DFC_LAYOUTS: new Set(["modal_dfc", "transform", "reversible_card"]),
}));

vi.mock("@/lib/db/deck-api", () => ({
  // The store's own PATCHes read the write budget from the client module.
  DECK_WRITE_TIMEOUT_MS: 15_000 as const,
  fetchDecks: vi.fn(async () => ({ decks: [], total: 0, page: 0, limit: 20 })),
  fetchDeck: vi.fn(async () => ({
    id: "deck-1",
    name: "Test Deck",
    format: "commander",
    targetBracket: 2,
    manualBracket: null,
    budget: null,
    description: "",
    tags: [],
    shareToken: null,
    shareEnabled: false,
    isPublic: false,
    isAIGenerated: false,
    commanderId: null,
    partnerId: null,
    companionId: null,
    pairingType: "none",
    cards: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  })),
  createDeck: vi.fn(async () => ({
    id: "deck-1",
    name: "Test",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    cards: [],
  })),
  updateDeck: vi.fn(async () => ({})),
  deleteDeck: vi.fn(async () => undefined),
  addCard: vi.fn(async (_deckId: string, payload: Record<string, unknown>) => ({
    ...payload,
    id: "saved-db-id",
    deckId: "deck-1",
    scryfallId: payload.scryfallId,
    isCommander: false,
    isPartner: false,
    isMaybeboard: payload.isMaybeboard ?? false,
  })),
  removeCard: vi.fn(async () => undefined),
  changeCommandZone: vi.fn(
    async (
      deckId: string,
      change: { readonly addCards: readonly Record<string, unknown>[] }
    ) => ({
      cards: change.addCards.map((payload) => ({
        ...payload,
        id: "saved-db-id",
        deckId,
        notes: null,
      })),
      version: 1,
    })
  ),
  updateCardCategory: vi.fn(async () => ({})),
  updateCardZone: vi.fn(async (_deckId: string, cardId: string, zone: string) => ({
    id: cardId,
    zone,
  })),
  duplicateDeck: vi.fn(async () => ({
    id: "deck-copy",
    name: "Copy of Test Deck",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    cards: [],
  })),
}));

vi.mock(import("@/hooks/useToast"), async (importOriginal) => {
  const { useToastStore } = await importOriginal();
  useToastStore.setState({ add: toastAdd });
  return { useToastStore };
});

vi.mock("@/lib/scryfall/images", () => ({
  getCardImageUri: vi.fn((_card: unknown, size: string) =>
    size === "art"
      ? "https://example.com/art.jpg"
      : "https://example.com/normal.jpg"
  ),
  buildScryfallImageUrl: vi.fn(
    (id: string, size: string, face: string) =>
      `https://cards.scryfall.io/${size}/${face}/${id}.webp`
  ),
}));

import { useDeckStore } from "@/lib/deck/store";
import * as deckApi from "@/lib/db/deck-api";
import type { Deck, DeckCard } from "@/lib/deck/types";

function makeDeckCard(id: string, name: string, extra: Partial<DeckCard> = {}): DeckCard {
  return {
    id,
    name,
    manaCost: "{1}",
    cmc: 1,
    typeLine: "Creature",
    oracleText: "",
    colorIdentity: [],
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: "https://example.com/normal.jpg",
    artCropUri: "https://example.com/art.jpg",
    category: "creature",
    quantity: 1,
    zone: "main" as const,
    ...extra,
  };
}

function seedDeck(extra: Partial<Deck> = {}): Deck {
  return {
    id: "deck-1",
    name: "Test Deck",
    commander: null,
    partner: null,
    companion: null,
    pairingType: "none",
    cards: [],
    maybeboard: [],
    format: "commander",
    cardRowCount: 0,
    targetBracket: 2 as 1 | 2 | 3 | 4,
    manualBracket: null as 1 | 2 | 3 | 4 | null,
    budget: null,
    description: "",
    tags: [],
    shareToken: null,
    shareEnabled: false,
    isPublic: false,
    isAIGenerated: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  useDeckStore.setState({
    decks: { "deck-1": seedDeck() },
    activeDeckId: "deck-1",
    isSyncing: false,
    gameChangerNames: new Set(),
    bannedNames: new Set(),
  });
});

// ── forceSave ─────────────────────────────────────────────────────────────────

describe("useDeckStore — forceSave", () => {
  it("does not recreate a deleted deck from a late refresh response", async () => {
    const response = await deckApi.fetchDeck("deck-1");
    const pending = Promise.withResolvers<deckApi.ApiDeck>();
    vi.mocked(deckApi.fetchDeck).mockReturnValueOnce(pending.promise);

    const refresh = useDeckStore.getState().forceSave();
    await useDeckStore.getState().deleteDeck("deck-1");
    pending.resolve(response);
    await refresh;

    expect(useDeckStore.getState().decks["deck-1"]).toBeUndefined();
    expect(useDeckStore.getState().activeDeckId).toBeNull();
    expect(useDeckStore.getState().isSyncing).toBe(false);
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it("still refreshes a deck when its deletion is rejected", async () => {
    const response = await deckApi.fetchDeck("deck-1");
    const pending = Promise.withResolvers<deckApi.ApiDeck>();
    vi.mocked(deckApi.fetchDeck).mockReturnValueOnce(pending.promise);
    vi.mocked(deckApi.deleteDeck).mockRejectedValueOnce(new Error("offline"));

    const refresh = useDeckStore.getState().forceSave();
    await expect(useDeckStore.getState().deleteDeck("deck-1")).rejects.toThrow("offline");
    toastAdd.mockClear();
    pending.resolve({ ...response, name: "Refreshed deck" });
    await refresh;

    expect(useDeckStore.getState().decks["deck-1"]?.name).toBe("Refreshed deck");
    expect(useDeckStore.getState().activeDeckId).toBe("deck-1");
    expect(useDeckStore.getState().isSyncing).toBe(false);
    expect(recordedToasts(toastAdd)).toContainEqual([
      "success",
      "✓ Deck saved",
    ]);
  });

  it("does nothing when no active deck", async () => {
    useDeckStore.setState({ activeDeckId: null });
    await useDeckStore.getState().forceSave();
    expect(deckApi.fetchDeck).not.toHaveBeenCalled();
  });

  it("calls fetchDeck and resets isSyncing on success", async () => {
    vi.mocked(deckApi.fetchDeck).mockResolvedValueOnce({
      id: "deck-1", name: "Test Deck", format: "commander",
      targetBracket: 2, manualBracket: null, budget: null,
      description: "", tags: [], shareToken: null, shareEnabled: false,
      isPublic: false, isAIGenerated: false, commanderId: null, partnerId: null,
      companionId: null, pairingType: "none", cards: [],
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    } as unknown as deckApi.ApiDeck);
    await useDeckStore.getState().forceSave();
    expect(deckApi.fetchDeck).toHaveBeenCalled();
    expect(useDeckStore.getState().isSyncing).toBe(false);
  });

  it("resets isSyncing even when fetchDeck throws", async () => {
    vi.mocked(deckApi.fetchDeck).mockRejectedValueOnce(new Error("network error"));
    await useDeckStore.getState().forceSave();
    expect(useDeckStore.getState().isSyncing).toBe(false);
  });

  it("reports a failed refresh without changing the current deck", async () => {
    const originalDeck = useDeckStore.getState().decks["deck-1"];
    vi.mocked(deckApi.fetchDeck).mockRejectedValueOnce(new Error("offline"));

    await useDeckStore.getState().forceSave();

    expect(useDeckStore.getState().decks["deck-1"]).toBe(originalDeck);
    expect(useDeckStore.getState().isSyncing).toBe(false);
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith(
      "error", { key: "deck.sync.refreshFailed" },
    );
  });

  it("does not report a failed refresh after the deck was deleted", async () => {
    const pending = Promise.withResolvers<deckApi.ApiDeck>();
    vi.mocked(deckApi.fetchDeck).mockReturnValueOnce(pending.promise);

    const refresh = useDeckStore.getState().forceSave();
    await useDeckStore.getState().deleteDeck("deck-1");
    pending.reject(new Error("offline"));
    await refresh;

    expect(useDeckStore.getState().decks["deck-1"]).toBeUndefined();
    expect(useDeckStore.getState().isSyncing).toBe(false);
    expect(toastAdd).not.toHaveBeenCalled();
  });
});

// ── promoteToCommander ────────────────────────────────────────────────────────

describe("useDeckStore — promoteToCommander", () => {
  it("does nothing when no active deck", async () => {
    useDeckStore.setState({ activeDeckId: null });
    await useDeckStore.getState().promoteToCommander("card-1");
    expect(deckApi.changeCommandZone).not.toHaveBeenCalled();
  });

  it("does nothing when card not found", async () => {
    await useDeckStore.getState().promoteToCommander("nonexistent");
    expect(deckApi.changeCommandZone).not.toHaveBeenCalled();
  });

  it("removes card from deck and sets it as commander in one request", async () => {
    const card = makeDeckCard("card-1", "Atraxa, Praetors' Voice", {
      scryfallId: "scryfall-atraxa",
      typeLine: "Legendary Creature — Phyrexian Angel Horror",
      colorIdentity: ["W", "U", "B", "G"],
    });
    useDeckStore.setState({
      decks: { "deck-1": seedDeck({ cards: [card] }) },
      activeDeckId: "deck-1",
    });

    await useDeckStore.getState().promoteToCommander("card-1");

    const state = useDeckStore.getState();
    // Card removed from main deck
    expect(state.decks["deck-1"].cards).toHaveLength(0);
    // Set as commander
    expect(state.decks["deck-1"].commander?.name).toBe("Atraxa, Praetors' Voice");
    // The row leaves and the commander enters in the same request
    expect(deckApi.changeCommandZone).toHaveBeenCalledWith(
      "deck-1",
      expect.objectContaining({
        removeCardIds: ["card-1"],
        commandZone: expect.objectContaining({ commanderId: "scryfall-atraxa" }),
      })
    );
    expect(deckApi.removeCard).not.toHaveBeenCalled();
  });
});

// ── swapCardPrinting ──────────────────────────────────────────────────────────

describe("useDeckStore — swapCardPrinting", () => {
  const mockPrinting = {
    id: "new-printing-id",
    name: "Lightning Bolt",
    mana_cost: "{R}",
    cmc: 1,
    type_line: "Instant",
    oracle_text: "Deal 3 damage.",
    color_identity: ["R"],
    colors: ["R"],
    set: "m11",
    set_name: "Magic 2011",
    rarity: "common" as const,
    prices: { usd: "2.00", usd_foil: null },
    image_uris: {
      small: "https://example.com/small.jpg",
      normal: "https://example.com/normal.jpg",
      large: "https://example.com/large.jpg",
      art_crop: "https://example.com/art.jpg",
      border_crop: "",
      png: "",
    },
    card_faces: undefined,
    keywords: [],
    legalities: { commander: "legal" as const },
  };

  it("does nothing when no active deck", async () => {
    useDeckStore.setState({ activeDeckId: null });
    globalThis.fetch = vi.fn();
    await useDeckStore.getState().swapCardPrinting("card-1", mockPrinting);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("updates card imageUri and scryfallId optimistically", async () => {
    const card = makeDeckCard("card-1", "Lightning Bolt", {
      category: "removal",
      quantity: 3,
      zone: "sideboard",
      notes: "Keep for creature-heavy pods",
    });
    useDeckStore.setState({
      decks: { "deck-1": seedDeck({ cards: [card] }) },
      activeDeckId: "deck-1",
    });

    globalThis.fetch = vi.fn().mockResolvedValueOnce({ ok: true });

    await useDeckStore.getState().swapCardPrinting("card-1", mockPrinting);

    const updated = useDeckStore.getState().decks["deck-1"].cards[0];
    expect(updated.scryfallId).toBe("new-printing-id");
    expect(updated.imageUri).toBe("https://example.com/normal.jpg");
    expect(updated).toMatchObject({
      id: "card-1",
      category: "removal",
      quantity: 3,
      zone: "sideboard",
      notes: "Keep for creature-heavy pods",
    });
    expect(useDeckStore.getState().isSyncing).toBe(false);
  });

  it.each(["network error", "server error"])("restores the previous printing after a %s", async (failure) => {
    const card = makeDeckCard("card-1", "Lightning Bolt", {
      scryfallId: "old-printing-id",
      imageUri: "https://example.com/old.jpg",
      artCropUri: "https://example.com/old-art.jpg",
      quantity: 3,
      zone: "sideboard",
    });
    useDeckStore.setState({
      decks: { "deck-1": seedDeck({ cards: [card] }) },
      activeDeckId: "deck-1",
    });

    globalThis.fetch = failure === "network error"
      ? vi.fn().mockRejectedValueOnce(new Error("network error"))
      : vi.fn().mockResolvedValueOnce({ ok: false, status: 500 });

    await useDeckStore.getState().swapCardPrinting("card-1", mockPrinting);

    expect(useDeckStore.getState().decks["deck-1"].cards[0]).toMatchObject({
      scryfallId: "old-printing-id",
      imageUri: "https://example.com/old.jpg",
      artCropUri: "https://example.com/old-art.jpg",
      quantity: 3,
      zone: "sideboard",
    });
    expect(useDeckStore.getState().isSyncing).toBe(false);
  });
});

// ── moveToMaybeboard error path ───────────────────────────────────────────────

describe("useDeckStore — moveToMaybeboard error path", () => {
  it("does nothing when no active deck", async () => {
    useDeckStore.setState({ activeDeckId: null });
    await useDeckStore.getState().moveToMaybeboard("card-1");
    expect(deckApi.updateCardZone).not.toHaveBeenCalled();
  });

  it("restores the main zone when the move fails", async () => {
    vi.mocked(deckApi.updateCardZone).mockRejectedValueOnce(new Error("api error"));

    const card = makeDeckCard("card-1", "Counterspell");
    useDeckStore.setState({
      decks: { "deck-1": seedDeck({ cards: [card] }) },
      activeDeckId: "deck-1",
    });

    await useDeckStore.getState().moveToMaybeboard("card-1");

    const state = useDeckStore.getState().decks["deck-1"];
    expect(state.cards).toHaveLength(1);
    expect(state.cards[0].zone).toBe("main");
    expect(state.maybeboard).toHaveLength(0);
  });
});

// ── moveToDeck error path ─────────────────────────────────────────────────────

describe("useDeckStore — moveToDeck error path", () => {
  it("does nothing when no active deck", async () => {
    useDeckStore.setState({ activeDeckId: null });
    await useDeckStore.getState().moveToDeck("card-1");
    expect(deckApi.updateCardZone).not.toHaveBeenCalled();
  });

  it("restores the maybeboard when the move fails", async () => {
    vi.mocked(deckApi.updateCardZone).mockRejectedValueOnce(new Error("api error"));

    const card = makeDeckCard("maybe-1", "Swords to Plowshares", { zone: "maybeboard" });
    useDeckStore.setState({
      decks: { "deck-1": seedDeck({ cards: [card], maybeboard: [card] }) },
      activeDeckId: "deck-1",
    });

    await useDeckStore.getState().moveToDeck("maybe-1");

    const state = useDeckStore.getState().decks["deck-1"];
    expect(state.maybeboard).toHaveLength(1);
    expect(state.cards).toHaveLength(1);
    expect(state.cards[0].zone).toBe("maybeboard");
  });
});

// ── addToMaybeboard error path ────────────────────────────────────────────────

describe("useDeckStore — addToMaybeboard error path", () => {
  it("rolls back the optimistic card when API throws", async () => {
    vi.mocked(deckApi.addCard).mockRejectedValueOnce(new Error("api error"));

    const scryfallCard = {
      id: "scryfall-1",
      name: "Sol Ring",
      mana_cost: "{1}",
      cmc: 1,
      type_line: "Artifact",
      oracle_text: "{T}: Add {C}{C}.",
      color_identity: [] as string[],
      colors: [] as string[],
      set: "lea",
      set_name: "Limited Edition Alpha",
      rarity: "uncommon" as const,
      prices: { usd: "50.00", usd_foil: null },
      image_uris: {
        small: "",
        normal: "https://example.com/normal.jpg",
        large: "",
        art_crop: "https://example.com/art.jpg",
        border_crop: "",
        png: "",
      },
      card_faces: undefined,
      keywords: [] as string[],
      legalities: { commander: "legal" as const },
    };

    await useDeckStore.getState().addToMaybeboard(scryfallCard);

    const state = useDeckStore.getState().decks["deck-1"];
    expect(state.maybeboard).toHaveLength(0);
    expect(state.cards).toHaveLength(0);
  });
});

// ── removeFromMaybeboard error path ──────────────────────────────────────────

describe("useDeckStore — removeFromMaybeboard error path", () => {
  it("puts the Considering card back when the removal fails", async () => {
    vi.mocked(deckApi.removeCard).mockRejectedValueOnce(new Error("api error"));

    const card = makeDeckCard("maybe-1", "Lightning Bolt");
    useDeckStore.setState({
      decks: { "deck-1": seedDeck({ maybeboard: [card] }) },
      activeDeckId: "deck-1",
    });

    await useDeckStore.getState().removeFromMaybeboard("maybe-1");

    const state = useDeckStore.getState().decks["deck-1"];
    expect(state.maybeboard.map((held) => held.name)).toEqual([
      "Lightning Bolt",
    ]);
  });
});

// ── setBudget error path ──────────────────────────────────────────────────────

describe("useDeckStore — setBudget error path", () => {
  it("restores a budget when removing its limit fails", async () => {
    useDeckStore.setState({ decks: { "deck-1": seedDeck({ budget: 100 }) } });
    vi.mocked(deckApi.updateDeck).mockRejectedValueOnce(new Error("offline"));
    await useDeckStore.getState().setBudget(null);
    expect(useDeckStore.getState().decks["deck-1"].budget).toBe(100);
  });

  it("preserves a different newer budget when an older save fails", async () => {
    const pending = Promise.withResolvers<Awaited<ReturnType<typeof deckApi.updateDeck>>>();
    vi.mocked(deckApi.updateDeck).mockReturnValueOnce(pending.promise);
    const olderSave = useDeckStore.getState().setBudget(200);
    await useDeckStore.getState().setBudget(300);
    pending.reject(new Error("offline"));
    await olderSave;
    expect(useDeckStore.getState().decks["deck-1"].budget).toBe(300);
  });

  it("does not recreate or warn about a deleted deck after a late failure", async () => {
    const pending = Promise.withResolvers<Awaited<ReturnType<typeof deckApi.updateDeck>>>();
    vi.mocked(deckApi.updateDeck).mockReturnValueOnce(pending.promise);
    const save = useDeckStore.getState().setBudget(200);
    await useDeckStore.getState().deleteDeck("deck-1");
    pending.reject(new Error("offline"));
    await save;
    expect(useDeckStore.getState().decks["deck-1"]).toBeUndefined();
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it("restores the previous budget when API throws", async () => {
    vi.mocked(deckApi.updateDeck).mockRejectedValueOnce(new Error("api error"));

    await useDeckStore.getState().setBudget(200);

    expect(useDeckStore.getState().decks["deck-1"].budget).toBeNull();
    expect(useDeckStore.getState().isSyncing).toBe(false);
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith("error", { key: "deck.sync.budgetFailed" });
  });
});

// ── addTag / removeTag error paths ────────────────────────────────────────────

describe("useDeckStore — addTag / removeTag error paths", () => {
  it("addTag restores the previous tags when API throws", async () => {
    vi.mocked(deckApi.updateDeck).mockRejectedValueOnce(new Error("api error"));

    await useDeckStore.getState().addTag("deck-1", "stax");

    expect(useDeckStore.getState().decks["deck-1"].tags).not.toContain("stax");
    expect(useDeckStore.getState().isSyncing).toBe(false);
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith("error", { key: "deck.sync.tagsFailed" });
  });

  it("removeTag restores the removed tag when API throws", async () => {
    useDeckStore.setState({
      decks: { "deck-1": seedDeck({ tags: ["stax", "budget"] }) },
      activeDeckId: "deck-1",
    });
    vi.mocked(deckApi.updateDeck).mockRejectedValueOnce(new Error("api error"));

    await useDeckStore.getState().removeTag("deck-1", "stax");

    expect(useDeckStore.getState().decks["deck-1"].tags).toEqual(["stax", "budget"]);
    expect(useDeckStore.getState().isSyncing).toBe(false);
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith("error", { key: "deck.sync.tagsFailed" });
  });
});

// ── loadDecks ─────────────────────────────────────────────────────────────────

describe("useDeckStore — loadDecks", () => {
  it("hydrates decks from API response", async () => {
    const apiDeck = {
      id: "deck-api",
      name: "API Deck",
      format: "commander",
      targetBracket: 2,
      manualBracket: null,
      budget: null,
      commanderId: null,
      partnerId: null,
      companionId: null,
      pairingType: "none",
      description: "",
      tags: [],
      shareToken: null,
      shareEnabled: false,
    isPublic: false,
      isAIGenerated: false,
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-01T00:00:00.000Z",
      cards: [
        {
          id: "card-db-1",
          deckId: "deck-api",
          scryfallId: "sf-1",
          name: "Sol Ring",
          manaCost: "{1}",
          cmc: 1,
          typeLine: "Artifact",
          oracleText: "{T}: Add {C}{C}.",
          colorIdentity: [],
          isGameChanger: false,
          isBanned: false,
          price: 1.5,
          imageUri: "https://example.com/sol.jpg",
          artCropUri: "https://example.com/sol-art.jpg",
          category: "ramp",
          quantity: 1,
          isCommander: false,
          isPartner: false,
          zone: "main",
        },
        {
          id: "commander-db",
          deckId: "deck-api",
          scryfallId: "sf-cmdr",
          name: "Atraxa",
          manaCost: "{W}{U}{B}{G}",
          cmc: 4,
          typeLine: "Legendary Creature",
          oracleText: "Proliferate.",
          colorIdentity: ["W", "U", "B", "G"],
          isGameChanger: false,
          isBanned: false,
          price: null,
          imageUri: "https://example.com/atraxa.jpg",
          artCropUri: "https://example.com/atraxa-art.jpg",
          category: "commander",
          quantity: 1,
          isCommander: true,
          isPartner: false,
          zone: "main",
        },
      ],
    };

    vi.mocked(deckApi.fetchDecks).mockResolvedValueOnce({ decks: [apiDeck], total: 1, page: 0, limit: 20 } as unknown as deckApi.ApiDeckListResponse);
    await useDeckStore.getState().loadDecks();

    const decks = useDeckStore.getState().decks;
    expect(decks["deck-api"]).toBeDefined();
    expect(decks["deck-api"].name).toBe("API Deck");
    expect(decks["deck-api"].commander?.name).toBe("Atraxa");
    expect(decks["deck-api"].cards).toHaveLength(1);
    expect(decks["deck-api"].cards[0].name).toBe("Sol Ring");
  });

  it("rebuilds card faces for DFC cards with // in name", async () => {
    const apiDeck = {
      id: "deck-dfc",
      name: "DFC Deck",
      format: "commander",
      targetBracket: 2,
      manualBracket: null,
      budget: null,
      commanderId: null,
      partnerId: null,
      companionId: null,
      pairingType: "none",
      description: "",
      tags: [],
      shareToken: null,
      shareEnabled: false,
    isPublic: false,
      isAIGenerated: false,
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-01T00:00:00.000Z",
      cards: [
        {
          id: "dfc-card",
          deckId: "deck-dfc",
          scryfallId: "sf-dfc",
          name: "Delver of Secrets // Insectile Aberration",
          manaCost: "{U}",
          cmc: 1,
          typeLine: "Creature — Human Wizard // Creature — Human Insect",
          oracleText: "At the beginning... // Flying",
          colorIdentity: ["U"],
          isGameChanger: false,
          isBanned: false,
          price: null,
          imageUri: "",
          artCropUri: "",
          category: "creature",
          quantity: 1,
          isCommander: false,
          isPartner: false,
          zone: "main",
        },
      ],
    };

    vi.mocked(deckApi.fetchDecks).mockResolvedValueOnce({ decks: [apiDeck], total: 1, page: 0, limit: 20 } as unknown as deckApi.ApiDeckListResponse);
    await useDeckStore.getState().loadDecks();

    const card = useDeckStore.getState().decks["deck-dfc"].cards[0];
    expect(card.cardFaces).toBeDefined();
    expect(card.cardFaces?.[0].name).toBe("Delver of Secrets");
    expect(card.cardFaces?.[1].name).toBe("Insectile Aberration");
  });

  it("resets isSyncing on loadDecks failure", async () => {
    vi.mocked(deckApi.fetchDecks).mockRejectedValueOnce(new Error("network"));
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    await useDeckStore.getState().loadDecks();
    expect(useDeckStore.getState().isSyncing).toBe(false);
    consoleSpy.mockRestore();
  });

  it("handles partner deduplication (same name as commander)", async () => {
    const apiDeck = {
      id: "deck-dup",
      name: "Dup Deck",
      format: "commander",
      targetBracket: 2,
      manualBracket: null,
      budget: null,
      commanderId: null,
      partnerId: null,
      companionId: null,
      pairingType: "none",
      description: "",
      tags: [],
      shareToken: null,
      shareEnabled: false,
    isPublic: false,
      isAIGenerated: false,
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-01T00:00:00.000Z",
      cards: [
        {
          id: "cmdr-1",
          deckId: "deck-dup",
          scryfallId: "sf-1",
          name: "Commander Card",
          manaCost: "",
          cmc: 3,
          typeLine: "Legendary Creature",
          oracleText: "",
          colorIdentity: [],
          isGameChanger: false,
          isBanned: false,
          price: null,
          imageUri: "",
          artCropUri: "",
          category: "commander",
          quantity: 1,
          isCommander: true,
          isPartner: false,
          zone: "main",
        },
        {
          id: "partner-dup",
          deckId: "deck-dup",
          scryfallId: "sf-2",
          name: "Commander Card",
          manaCost: "",
          cmc: 3,
          typeLine: "Legendary Creature",
          oracleText: "",
          colorIdentity: [],
          isGameChanger: false,
          isBanned: false,
          price: null,
          imageUri: "",
          artCropUri: "",
          category: "commander",
          quantity: 1,
          isCommander: false,
          isPartner: true,
          zone: "main",
        },
      ],
    };

    vi.mocked(deckApi.fetchDecks).mockResolvedValueOnce({ decks: [apiDeck], total: 1, page: 0, limit: 20 } as unknown as deckApi.ApiDeckListResponse);
    await useDeckStore.getState().loadDecks();

    const deck = useDeckStore.getState().decks["deck-dup"];
    expect(deck.commander?.name).toBe("Commander Card");
    // Partner should be null since same name as commander
    expect(deck.partner).toBeNull();
  });
});

// ── addDeckCard ──────────────────────────────────────────────────────────────

describe("useDeckStore — addDeckCard", () => {
  it("does nothing when no active deck", async () => {
    useDeckStore.setState({ activeDeckId: null });
    const card = makeDeckCard("card-1", "Sol Ring");
    await useDeckStore.getState().addDeckCard(card);
    expect(deckApi.addCard).not.toHaveBeenCalled();
  });

  it("adds a new card optimistically and persists", async () => {
    const card = makeDeckCard("card-1", "Sol Ring");
    await useDeckStore.getState().addDeckCard(card);
    const deck = useDeckStore.getState().decks["deck-1"];
    expect(deck.cards.some((c) => c.name === "Sol Ring")).toBe(true);
    expect(deckApi.addCard).toHaveBeenCalled();
  });

  it("enriches card with gameChanger/banned status", async () => {
    useDeckStore.setState({
      gameChangerNames: new Set(["Sol Ring"]),
      bannedNames: new Set(),
    });
    const card = makeDeckCard("card-1", "Sol Ring");
    await useDeckStore.getState().addDeckCard(card);
    const deck = useDeckStore.getState().decks["deck-1"];
    const added = deck.cards.find((c) => c.name === "Sol Ring");
    expect(added?.isGameChanger).toBe(true);
  });
});

// ── notifyGameChangerAdded (via addCard flow) ───────────────────────────────

describe("useDeckStore — game changer notification", () => {
  it("adds game changer card with isGameChanger=true", async () => {
    useDeckStore.setState({
      gameChangerNames: new Set(["Mana Crypt"]),
      bannedNames: new Set(),
    });

    const scryfallCard = {
      id: "sf-gc",
      name: "Mana Crypt",
      mana_cost: "{0}",
      cmc: 0,
      type_line: "Artifact",
      oracle_text: "At the beginning of your upkeep, flip a coin.",
      color_identity: [] as string[],
      colors: [] as string[],
      set: "2xm",
      set_name: "Double Masters",
      rarity: "mythic" as const,
      prices: { usd: "150.00", usd_foil: null },
      image_uris: {
        small: "",
        normal: "https://example.com/mc.jpg",
        large: "",
        art_crop: "https://example.com/mc-art.jpg",
        border_crop: "",
        png: "",
      },
      card_faces: undefined,
      keywords: [] as string[],
      legalities: { commander: "legal" as const },
    };

    await useDeckStore.getState().addCard(scryfallCard);

    const deck = useDeckStore.getState().decks["deck-1"];
    const added = deck.cards.find((c) => c.name === "Mana Crypt");
    expect(added?.isGameChanger).toBe(true);
  });
});
