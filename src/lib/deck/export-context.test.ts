/**
 * The export context decides each card's layout (I-50 requirement 2.1): a
 * deck exports the same names whatever way its cards reached the store, and
 * the same deck and context give the same bytes (1.5).
 *
 * The decks here load the way the builder loads a saved deck: through the
 * deck API's row mapper, `apiDeckToStoreDeck`, which keeps no `layout`, since
 * `DeckCard` has no `layout` column (`prisma/schema.prisma`).
 */
import { describe, expect, it } from "vitest";
import {
  NO_EXPORT_CONTEXT,
  exportContextOf,
  exportDeck,
  uncheckedNames,
} from "@/lib/deck/export";
import type { ApiDeck, ApiDeckCard } from "@/lib/db/deck-api";
import { apiDeckToStoreDeck } from "@/lib/deck/store-factories";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

/** Fire // Ice (DMR 215) on Scryfall: https://scryfall.com/card/dmr/215/fire-ice, read 2026-12-04. */
const FIRE_ICE_ID = "18303862-4726-4136-814f-157aa7006579";
/** Sol Ring, any printing: one name. */
const SOL_RING_ID = "00000000-0000-4000-8000-0000000000a1";

/** A deck row as `GET /api/decks/[id]` sends it: no `layout`, which no column stores. */
function aSavedRow(
  card: Partial<DeckCard> & Pick<DeckCard, "id" | "name">
): ApiDeckCard {
  return {
    ...aDeckCard(card),
    deckId: "deck-1",
    scryfallId: card.scryfallId ?? "",
    isCommander: false,
    isPartner: false,
    zone: card.zone ?? "main",
  };
}

/** The deck the builder holds after opening the saved deck `rows`. */
function aLoadedDeck(rows: readonly ApiDeckCard[]): Deck {
  const saved: ApiDeck = {
    id: "deck-1",
    name: "Izzet Spells",
    format: "commander",
    targetBracket: 3,
    manualBracket: null,
    budget: null,
    description: "",
    tags: [],
    shareToken: null,
    shareEnabled: false,
    isPublic: false,
    isAIGenerated: false,
    commanderId: null,
    commanderName: null,
    partnerId: null,
    companionId: null,
    pairingType: "none",
    companion: null,
    maybeboard: [],
    cards: [...rows],
    createdAt: "2026-12-04T00:00:00.000Z",
    updatedAt: "2026-12-04T00:00:00.000Z",
  };
  return apiDeckToStoreDeck(saved);
}

const SAVED_FIRE_ICE = aSavedRow({
  id: "row-1",
  name: "Fire // Ice",
  scryfallId: FIRE_ICE_ID,
  category: "instant",
});
const SAVED_SOL_RING = aSavedRow({
  id: "row-2",
  name: "Sol Ring",
  scryfallId: SOL_RING_ID,
  category: "ramp",
});

const SPLIT_CONTEXT = exportContextOf([
  aCardPlatformInfo({ scryfallId: FIRE_ICE_ID, layout: "split" }),
  aCardPlatformInfo({ scryfallId: SOL_RING_ID, layout: "normal" }),
]);

/** The `Name` attributes of a `.dek` file, in file order. */
function dekNames(content: string): string[] {
  return [...content.matchAll(/Name="([^"]*)"/g)].map(
    (match) => match[1] ?? ""
  );
}

describe("the export context", () => {
  it("writes a split card of a saved deck as Fire/Ice for Magic Online when the context says split", () => {
    const deck = aLoadedDeck([SAVED_FIRE_ICE, SAVED_SOL_RING]);

    const result = exportDeck(deck, "mtgo", SPLIT_CONTEXT);

    expect(dekNames(result.content)).toEqual(["Fire/Ice", "Sol Ring"]);
    expect(uncheckedNames(deck, SPLIT_CONTEXT)).toEqual([]);
  });

  it("keeps the stored full name of a card the context has no facts for, and names it unchecked", () => {
    const deck = aLoadedDeck([SAVED_FIRE_ICE, SAVED_SOL_RING]);

    const result = exportDeck(deck, "mtgo", NO_EXPORT_CONTEXT);

    expect(dekNames(result.content)).toEqual(["Fire // Ice", "Sol Ring"]);
    expect(uncheckedNames(deck, NO_EXPORT_CONTEXT)).toEqual(["Fire // Ice"]);
  });

  it("reads the layout from the context only, never from the card", () => {
    const addedThisSession = aDeckCard({
      id: "added",
      name: "Fire // Ice",
      scryfallId: FIRE_ICE_ID,
      layout: "split",
    });
    const deck = aDeck({ cards: [addedThisSession] });

    expect(
      dekNames(exportDeck(deck, "mtgo", NO_EXPORT_CONTEXT).content)
    ).toEqual(["Fire // Ice"]);
  });

  it("writes the same bytes for a card added this session and the same card loaded from the server", () => {
    const addedThisSession = aDeck({
      name: "Izzet Spells",
      cards: [
        aDeckCard({
          id: "added",
          name: "Fire // Ice",
          scryfallId: FIRE_ICE_ID,
          layout: "split",
        }),
      ],
    });
    const loaded = aLoadedDeck([SAVED_FIRE_ICE]);

    expect(exportDeck(addedThisSession, "mtgo", SPLIT_CONTEXT).content).toBe(
      exportDeck(loaded, "mtgo", SPLIT_CONTEXT).content
    );
  });

  it("does not report a one-name card the context misses: every target writes it as stored", () => {
    const deck = aLoadedDeck([SAVED_SOL_RING]);

    expect(uncheckedNames(deck, NO_EXPORT_CONTEXT)).toEqual([]);
  });

  it("reports a multi-face card stored without a Scryfall id, and each name once", () => {
    const deck = aDeck({
      commander: aDeckCard({
        id: "cmd",
        name: "Esika, God of the Tree // The Prismatic Bridge",
      }),
      cards: [
        aDeckCard({ id: "main", name: "Fire // Ice", scryfallId: FIRE_ICE_ID }),
        aDeckCard({
          id: "side",
          name: "Fire // Ice",
          scryfallId: FIRE_ICE_ID,
          zone: "sideboard",
        }),
      ],
    });

    expect(uncheckedNames(deck, NO_EXPORT_CONTEXT)).toEqual([
      "Esika, God of the Tree // The Prismatic Bridge",
      "Fire // Ice",
    ]);
  });
});
