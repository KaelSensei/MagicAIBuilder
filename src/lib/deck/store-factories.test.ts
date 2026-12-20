import { describe, it, expect } from "vitest";
import {
  apiCardToDeckCard,
  buildCardFaces,
  createEmptyDeck,
  deckCardCount,
  isDeckStub,
  makeDeckCard,
  apiDeckToStoreDeck,
} from "./store-factories";
import type { Deck } from "./types";
import type { ApiDeckCard } from "@/lib/db/deck-api";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { emptyApiDeck } from "@/test/in-memory-deck-api";

/**
 * These were only ever exercised through store actions, so a mapping bug
 * surfaced as a failing deck operation several layers away. Testing them
 * directly is the point of pulling them out of the store.
 */

function scryfallCard(overrides: Partial<ScryfallCard> = {}): ScryfallCard {
  return aScryfallCard({
    id: "11111111-1111-4111-8111-111111111111",
    name: "Sol Ring",
    mana_cost: "{1}",
    cmc: 1,
    type_line: "Artifact",
    oracle_text: "{T}: Add {C}{C}.",
    ...overrides,
  });
}

/** A saved main-deck row: no layout, and the two parts of each field joined. */
function anApiDeckCard(fields: Partial<ApiDeckCard>): ApiDeckCard {
  return {
    ...makeDeckCard(scryfallCard()),
    id: "row-1",
    deckId: "deck-1",
    scryfallId: "11111111-1111-4111-8111-111111111111",
    isCommander: false,
    isPartner: false,
    zone: "main",
    ...fields,
  };
}

const DFC = scryfallCard({
  name: "Delver of Secrets // Insectile Aberration",
  layout: "transform",
  mana_cost: undefined,
  oracle_text: undefined,
  type_line: "Creature — Human Wizard // Creature — Human Insect",
  card_faces: [
    {
      name: "Delver of Secrets",
      mana_cost: "{U}",
      type_line: "Creature — Human Wizard",
      oracle_text: "Look at the top card.",
      power: "1",
      toughness: "1",
    },
    {
      name: "Insectile Aberration",
      type_line: "Creature — Human Insect",
      oracle_text: "Flying.",
      power: "3",
      toughness: "2",
    },
  ],
});

describe("buildCardFaces", () => {
  it("returns nothing for a single-faced card", () => {
    expect(buildCardFaces(scryfallCard())).toBeUndefined();
  });

  it("returns nothing for a layout that is not double-faced, even with two faces", () => {
    const split = scryfallCard({
      layout: "normal",
      card_faces: DFC.card_faces,
    });
    expect(buildCardFaces(split)).toBeUndefined();
  });

  it("returns nothing when a double-faced layout is missing its second face", () => {
    const broken = scryfallCard({
      layout: "transform",
      card_faces: [DFC.card_faces![0]],
    });
    expect(buildCardFaces(broken)).toBeUndefined();
  });

  it("maps both faces, falling back to a derived image when the face has none", () => {
    const faces = buildCardFaces(DFC);
    expect(faces?.[0].name).toBe("Delver of Secrets");
    expect(faces?.[1].name).toBe("Insectile Aberration");
    // No image_uris on either face, so both fall back to the card-level builder.
    expect(faces?.[0].imageUri).toContain("front");
    expect(faces?.[1].imageUri).toContain("back");
  });
});

describe("makeDeckCard", () => {
  it("maps a single-faced card into deck shape", () => {
    const card = makeDeckCard(
      scryfallCard({ prices: { usd: "1.50", usd_foil: null, eur: null } })
    );
    expect(card).toMatchObject({
      name: "Sol Ring",
      manaCost: "{1}",
      quantity: 1,
      zone: "main",
      price: 1.5,
      isGameChanger: false,
      isBanned: false,
    });
    expect(card.cardFaces).toBeUndefined();
  });

  it("reports no price rather than NaN when Scryfall has none", () => {
    expect(makeDeckCard(scryfallCard()).price).toBeNull();
  });

  it("takes mana cost and P/T from the front face of a double-faced card, and the rules of both", () => {
    const card = makeDeckCard(DFC);
    expect(card.manaCost).toBe("{U}");
    expect(card.oracleText).toBe("Look at the top card. // Flying.");
    expect(card.power).toBe("1");
    expect(card.toughness).toBe("1");
    expect(card.cardFaces).toHaveLength(2);
  });

  it("flags an MDFC whose back is a land, which is what makes it count flexibly", () => {
    const mdfc = scryfallCard({
      name: "Agadeem's Awakening // Agadeem, the Undercrypt",
      layout: "modal_dfc",
      card_faces: [
        {
          name: "Agadeem's Awakening",
          mana_cost: "{B}{B}{B}",
          type_line: "Sorcery",
        },
        { name: "Agadeem, the Undercrypt", type_line: "Land" },
      ],
    });
    expect(makeDeckCard(mdfc).isFlexibleLand).toBe(true);
  });

  it("does not flag a transform card whose back is a creature", () => {
    expect(makeDeckCard(DFC).isFlexibleLand).toBe(false);
  });

  it("normalises an empty power/toughness to null rather than an empty string", () => {
    const card = makeDeckCard(scryfallCard({ power: "", toughness: "" }));
    expect(card.power).toBeNull();
    expect(card.toughness).toBeNull();
  });
});

describe("apiCardToDeckCard — a card whose back is a land", () => {
  it("flags a modal card, whose land can be played from the hand (CR 712.9)", () => {
    expect(
      apiCardToDeckCard(
        anApiDeckCard({
          name: "Shatterskull Smashing // Shatterskull, the Hammer Pass",
          typeLine: "Sorcery // Land",
          manaCost: "{X}{R}{R}",
          oracleText:
            "Shatterskull Smashing deals X damage divided as you choose among up to two target creatures and/or planeswalkers. If X is 6 or more, Shatterskull Smashing deals twice X damage divided as you choose among them instead. // As this land enters, you may pay 3 life. If you don't, it enters tapped.\n{T}: Add {R}.",
        })
      ).isFlexibleLand
    ).toBe(true);
  });

  it("does not flag a card that only transforms into a land, as before the reload", () => {
    expect(
      apiCardToDeckCard(
        anApiDeckCard({
          name: "Treasure Map // Treasure Cove",
          typeLine: "Artifact // Land",
          manaCost: "{2}",
          oracleText:
            "{1}, {T}: Scry 1. Put a landmark counter on this artifact. Then if there are three or more landmark counters on it, remove those counters, transform this artifact, and create three Treasure tokens. // {T}: Add {C}.\n{T}, Sacrifice a Treasure: Draw a card.",
        })
      ).isFlexibleLand
    ).toBeFalsy();
  });
});

describe("createEmptyDeck", () => {
  it("starts empty, in the command zone's default pairing, as Commander", () => {
    const deck = createEmptyDeck("d1", "My Deck");
    expect(deck).toMatchObject({
      id: "d1",
      name: "My Deck",
      format: "commander",
      commander: null,
      partner: null,
      companion: null,
      pairingType: "none",
    });
    expect(deck.cards).toEqual([]);
  });

  it("honours a non-Commander format", () => {
    expect(createEmptyDeck("d2", "Modern deck", "modern").format).toBe(
      "modern"
    );
  });
});

describe("isDeckStub", () => {
  function deck(overrides: Partial<Deck>): Deck {
    return { ...createEmptyDeck("d", "d"), ...overrides };
  }

  it("calls a deck a stub while it holds fewer cards than it claims", () => {
    // GET /api/decks returns the command zone and a count, not the 99.
    expect(isDeckStub(deck({ cardRowCount: 100, cards: [] }))).toBe(true);
  });

  it("counts the command zone toward the loaded total", () => {
    const commander = makeDeckCard(scryfallCard());
    expect(isDeckStub(deck({ cardRowCount: 1, cards: [], commander }))).toBe(
      false
    );
  });

  it("is not a stub once the cards are loaded", () => {
    const cards = [makeDeckCard(scryfallCard())];
    expect(isDeckStub(deck({ cardRowCount: 1, cards }))).toBe(false);
  });

  it("treats an empty deck as loaded, not as a stub", () => {
    expect(isDeckStub(deck({ cardRowCount: 0, cards: [] }))).toBe(false);
  });
});

describe("deckCardCount", () => {
  function deck(overrides: Partial<Deck>): Deck {
    return { ...createEmptyDeck("d", "d"), ...overrides };
  }

  it("takes a stub's count from the copies the listing summed", () => {
    expect(deckCardCount(deck({ cardRowCount: 71, cardCopyCount: 100 }))).toBe(
      100
    );
  });

  it("falls back to a stub's row count when the listing sent no copies", () => {
    expect(deckCardCount(deck({ cardRowCount: 71 }))).toBe(71);
  });

  // CR 903.5a: the commander counts toward the deck; the sideboard does not.
  it("counts a loaded deck's copies from its rows, ignoring a stale listing count", () => {
    const commander = makeDeckCard(scryfallCard());
    const loaded = deck({
      commander,
      cards: [
        { ...makeDeckCard(scryfallCard({ name: "Forest" })), quantity: 30 },
        {
          ...makeDeckCard(scryfallCard({ name: "Negate" })),
          zone: "sideboard",
        },
      ],
      cardRowCount: 3,
      cardCopyCount: 7,
    });

    expect(deckCardCount(loaded)).toBe(31);
  });
});

describe("apiDeckToStoreDeck version", () => {
  it("keeps the version the server answered with the whole deck", () => {
    const deck = apiDeckToStoreDeck({ ...emptyApiDeck("deck-1"), version: 7 });

    expect(deck.version).toBe(7);
  });

  it("holds no version for a deck answered without one, such as a guest deck", () => {
    expect(apiDeckToStoreDeck(emptyApiDeck("deck-1")).version).toBeUndefined();
  });
});

describe("apiDeckToStoreDeck zones", () => {
  it("keeps persisted secondary cards in cards and mirrors maybeboard", () => {
    const deck = apiDeckToStoreDeck({
      id: "deck-zones",
      name: "Zone Deck",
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
      companion: null,
      pairingType: "none",
      cards: [
        {
          id: "main-card",
          deckId: "deck-zones",
          scryfallId: "sf-main",
          name: "Main Card",
          manaCost: "{1}",
          cmc: 1,
          typeLine: "Artifact",
          oracleText: "",
          colorIdentity: [],
          isGameChanger: false,
          isBanned: false,
          price: null,
          imageUri: "",
          artCropUri: "",
          category: "artifact",
          quantity: 1,
          isCommander: false,
          isPartner: false,
          zone: "main",
        },
        {
          id: "side-card",
          deckId: "deck-zones",
          scryfallId: "sf-side",
          name: "Side Card",
          manaCost: "{1}",
          cmc: 1,
          typeLine: "Artifact",
          oracleText: "",
          colorIdentity: [],
          isGameChanger: false,
          isBanned: false,
          price: null,
          imageUri: "",
          artCropUri: "",
          category: "artifact",
          quantity: 1,
          isCommander: false,
          isPartner: false,
          zone: "sideboard",
        },
        {
          id: "maybe-card",
          deckId: "deck-zones",
          scryfallId: "sf-maybe",
          name: "Maybe Card",
          manaCost: "{1}",
          cmc: 1,
          typeLine: "Artifact",
          oracleText: "",
          colorIdentity: [],
          isGameChanger: false,
          isBanned: false,
          price: null,
          imageUri: "",
          artCropUri: "",
          category: "artifact",
          quantity: 1,
          isCommander: false,
          isPartner: false,
          zone: "maybeboard",
        },
      ],
      maybeboard: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    expect(deck.cards.map((card) => card.zone)).toEqual([
      "main",
      "sideboard",
      "maybeboard",
    ]);
    expect(deck.maybeboard.map((card) => card.id)).toEqual(["maybe-card"]);
  });
});

describe("apiDeckToStoreDeck brackets", () => {
  /** A stored deck with no cards and the given raw bracket columns. */
  function storedDeck(
    targetBracket: number,
    manualBracket: number | null
  ): Deck {
    return apiDeckToStoreDeck({
      id: "deck-brackets",
      name: "Bracket Deck",
      format: "commander",
      targetBracket,
      manualBracket,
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
      companion: null,
      pairingType: "none",
      cards: [],
      maybeboard: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
  }

  it("keeps cEDH (Bracket 5) as a target and as a manual override", () => {
    const deck = storedDeck(5, 5);
    expect(deck.targetBracket).toBe(5);
    expect(deck.manualBracket).toBe(5);
  });

  it("falls back to the default target and no override for values outside 1–5", () => {
    const deck = storedDeck(6, 0);
    expect(deck.targetBracket).toBe(3);
    expect(deck.manualBracket).toBeNull();
  });
});
