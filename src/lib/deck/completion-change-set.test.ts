/**
 * What a whole completion proposal may write (I-76 requirements 4.3, 8.1 and 8.3): every rule a
 * proposal obeys, checked again on the server's own card data, and all of the cards or none.
 *
 * Sociable: the real legality, size and combo rules, on sources written by hand.
 */
import { describe, expect, it, vi } from "vitest";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { ReviewedDeck } from "./change-set/change-set-store";
import { aReviewedDeck } from "./change-set/testing/a-reviewed-deck";
import type { SeedRow } from "./change-set/testing/change-set-store-contract";
import {
  planCompletion,
  type CompletionOrder,
  type CompletionSources,
} from "./completion-change-set";
import { newDeckCard } from "./testing/deck-repository-contract";
import type { PrintingColumns } from "./types";

const aCard = (name: string, overrides: Partial<ScryfallCard> = {}) =>
  aScryfallCard({
    id: `00000000-0000-4000-8000-${Buffer.from(name.padEnd(6).slice(0, 6)).toString("hex")}`,
    name,
    type_line: "Artifact",
    legalities: { commander: "legal" },
    ...overrides,
  });
const STONE = aCard("Stone");
const ORB = aCard("Orb");
const ISLAND = aCard("Island", {
  type_line: "Basic Land — Island",
  color_identity: ["U"],
});
const PLAINS = aCard("Plains", {
  type_line: "Basic Land — Plains",
  color_identity: ["W"],
});

const row = (name: string, overrides: Partial<SeedRow> = {}): SeedRow => ({
  ...newDeckCard(name),
  notes: null,
  ...overrides,
});
const BOSS = row("Boss", {
  isCommander: true,
  category: "commander",
  colorIdentity: ["U"],
});
const HELD_ISLANDS = row("Island", {
  quantity: 4,
  typeLine: "Basic Land — Island",
  category: "land",
});

const aDeck = (
  cards: readonly SeedRow[] = [BOSS, HELD_ISLANDS],
  overrides: Partial<ReviewedDeck> = {}
) => aReviewedDeck(cards, overrides);

/** Sources that own and know these cards, with no combo known. */
const sourcesWith = (
  cards: readonly ScryfallCard[] = [STONE, ORB, ISLAND, PLAINS],
  overrides: Partial<CompletionSources> = {}
): CompletionSources => ({
  ownedPrintings: (ids) => Promise.resolve(new Set(ids)),
  cardsById: (ids) =>
    Promise.resolve(cards.filter(({ id }) => ids.includes(id))),
  basicsByName: (names) =>
    Promise.resolve(cards.filter(({ name }) => names.includes(name))),
  printingsByRule: () => Promise.resolve(new Map()),
  combosOf: () => Promise.resolve([]),
  ...overrides,
});

const order = (overrides: Partial<CompletionOrder> = {}): CompletionOrder => ({
  cards: [STONE.id, ORB.id],
  basics: [],
  ...overrides,
});

describe("the rows of a proposal", () => {
  it("are built from Scryfall's data, one copy of each card", async () => {
    const planned = await planCompletion(aDeck(), order(), sourcesWith());

    expect(planned).toMatchObject({
      kind: "ready",
      edit: {
        removeCardIds: [],
        quantityChanges: [],
        addCards: [
          { scryfallId: STONE.id, name: "Stone", quantity: 1, zone: "main" },
          { scryfallId: ORB.id, name: "Orb", quantity: 1, zone: "main" },
        ],
      },
    });
  });

  it("raise a basic land the main deck holds, and add a row for another", async () => {
    const considered = row("Island", { zone: "maybeboard" });
    const planned = await planCompletion(
      aDeck([considered, { ...BOSS, colorIdentity: ["U", "W"] }, HELD_ISLANDS]),
      order({
        cards: [],
        basics: [
          { name: "Island", count: 8 },
          { name: "Plains", count: 10 },
        ],
      }),
      sourcesWith()
    );

    expect(planned).toMatchObject({
      kind: "ready",
      edit: {
        quantityChanges: [{ quantity: 12 }],
        addCards: [{ name: "Plains", quantity: 10 }],
      },
    });
  });

  it("say that a proposed card is owned, and give no reason for a basic land", async () => {
    const planned = await planCompletion(
      aDeck([{ ...BOSS, colorIdentity: ["U", "W"] }]),
      order({ cards: [STONE.id], basics: [{ name: "Plains", count: 3 }] }),
      sourcesWith()
    );

    expect(planned).toMatchObject({
      edit: {
        addCards: [
          { name: "Stone", printingSource: "owned" },
          { name: "Plains", printingSource: "legacy" },
        ],
      },
    });
  });
});

describe("the printings of a proposal, under the player's saved rule (I-57 slice 5)", () => {
  const ruled = (scryfallId: string): PrintingColumns => ({
    scryfallId,
    imageUri: `https://cards.scryfall.io/${scryfallId}.webp`,
    artCropUri: "https://cards.scryfall.io/art.webp",
    price: 0.1,
    priceEur: 0.08,
    printingSource: "rule",
  });
  const RULED_ID = "00000000-0000-4000-8000-0000000000aa";

  it("a new basic land takes the rule's, and an owned card keeps its own", async () => {
    const printingsByRule = vi.fn((names: readonly string[]) =>
      Promise.resolve(new Map(names.map((name) => [name, ruled(RULED_ID)])))
    );
    const planned = await planCompletion(
      aDeck([{ ...BOSS, colorIdentity: ["U", "W"] }, HELD_ISLANDS]),
      order({
        cards: [STONE.id],
        basics: [
          { name: "Island", count: 2 },
          { name: "Plains", count: 3 },
        ],
      }),
      sourcesWith(undefined, { printingsByRule })
    );

    expect(planned).toMatchObject({
      edit: {
        quantityChanges: [{ quantity: 6 }],
        addCards: [
          { name: "Stone", scryfallId: STONE.id, printingSource: "owned" },
          { name: "Plains", quantity: 3, ...ruled(RULED_ID) },
        ],
      },
    });
    // The Islands join a row that keeps its printing (2.6).
    expect(printingsByRule.mock.calls).toEqual([[["Plains"]]]);
  });

  it("a basic land keeps the one its name found when the rule gives none", async () => {
    const planned = await planCompletion(
      aDeck([{ ...BOSS, colorIdentity: ["U", "W"] }]),
      order({ cards: [], basics: [{ name: "Plains", count: 3 }] }),
      sourcesWith()
    );

    expect(planned).toMatchObject({
      edit: {
        addCards: [{ scryfallId: PLAINS.id, printingSource: "legacy" }],
      },
    });
  });
});

describe("a proposal that no longer fits is refused whole", () => {
  const refusalOf = async (
    deck: ReviewedDeck,
    sources: CompletionSources,
    asked = order()
  ) => planCompletion(deck, asked, sources);

  it("names a card that left the collection, and asks Scryfall nothing", async () => {
    const cardsById = vi.fn();

    expect(
      await refusalOf(
        aDeck(),
        sourcesWith(undefined, {
          ownedPrintings: () => Promise.resolve(new Set([STONE.id])),
          cardsById,
        })
      )
    ).toEqual({ kind: "refused", items: [ORB.id] });

    expect(cardsById).not.toHaveBeenCalled();
  });

  it.each<[string, Partial<ScryfallCard>]>([
    ["banned (CR 903.5)", { legalities: { commander: "banned" } }],
    ["outside the colour identity (CR 903.5c)", { color_identity: ["R"] }],
    ["an extra turn", { oracle_text: "Take an extra turn after this one." }],
  ])("names a card that is %s", async (_case, overrides) => {
    const misfit = { ...ORB, ...overrides };

    expect(await refusalOf(aDeck(), sourcesWith([STONE, misfit]))).toEqual({
      kind: "refused",
      items: [ORB.id],
    });
  });

  it("names a card the sideboard holds already (CR 903.5b)", async () => {
    const deck = aDeck([BOSS, row("Orb", { zone: "sideboard" })]);

    expect(await refusalOf(deck, sourcesWith())).toEqual({
      kind: "refused",
      items: [ORB.id],
    });
  });

  it("names the Game Changer past Bracket 3's three, the ones before it staying fit", async () => {
    const changers = ["Uno", "Dos", "Tres", "Quatro"].map((name) =>
      aCard(name, { game_changer: true })
    );
    const last = changers.at(-1);

    expect(
      await refusalOf(
        aDeck(),
        sourcesWith(changers),
        order({ cards: changers.map(({ id }) => id) })
      )
    ).toEqual({ kind: "refused", items: [last?.id] });
  });

  it("names a basic land of another colour", async () => {
    expect(
      await refusalOf(
        aDeck(),
        sourcesWith(),
        order({ cards: [], basics: [{ name: "Plains", count: 1 }] })
      )
    ).toEqual({ kind: "refused", items: ["Plains"] });
  });

  it("names the card that finishes a two-card combo below Bracket 4", async () => {
    const combosOf = () =>
      Promise.resolve([{ cards: ["Stone", "Orb"], isInfinite: true }]);
    const sources = sourcesWith(undefined, { combosOf });

    expect(await refusalOf(aDeck(), sources)).toEqual({
      kind: "refused",
      items: [ORB.id],
    });
    expect(
      await refusalOf(aDeck(undefined, { targetBracket: 4 }), sources)
    ).toMatchObject({ kind: "ready" });
  });

  it("goes on when the combo lookup fails, since the deck is the one looked up before", async () => {
    const sources = sourcesWith(undefined, {
      combosOf: () => Promise.resolve(null),
    });

    expect(await refusalOf(aDeck(), sources)).toMatchObject({ kind: "ready" });
  });

  it.each([
    [97, "ready"],
    [98, "refused"],
  ])(
    "counts to 100 cards with the commander (CR 903.5a): %i held, %s",
    async (quantity, kind) => {
      const deck = aDeck([BOSS, { ...HELD_ISLANDS, quantity }]);

      expect(await refusalOf(deck, sourcesWith())).toMatchObject({ kind });
    }
  );

  it.each([
    ["without a commander", aDeck([HELD_ISLANDS])],
    ["of another format", aDeck(undefined, { format: "modern" })],
    ["of an unknown format", aDeck(undefined, { format: "planechase" })],
  ])("serves no deck %s", async (_case, deck) => {
    expect(await refusalOf(deck, sourcesWith())).toEqual({
      kind: "refused",
      items: [],
    });
  });

  it("names every card and basic Scryfall gave no data for", async () => {
    expect(
      await refusalOf(
        aDeck(),
        sourcesWith([STONE]),
        order({ basics: [{ name: "Island", count: 2 }] })
      )
    ).toEqual({ kind: "noData", items: [ORB.id, "Island"] });
  });
});
