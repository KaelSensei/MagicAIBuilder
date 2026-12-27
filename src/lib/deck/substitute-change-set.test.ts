/**
 * What a swap may write (I-76 requirements 4.3, 8.3 and 9.3): one card out to Considering, one owned
 * card in, and every rule of the proposal checked again on the server's own card data.
 *
 * Sociable: the real roles, legality and combo rules, the change set use cases and their in-memory
 * store, on sources written by hand.
 */
import { describe, expect, it, vi } from "vitest";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { inMemoryChangeSetStore } from "./change-set/testing/in-memory-change-set-store";
import type { ReviewedDeck } from "./change-set/change-set-store";
import {
  applyChangeSet,
  revertChangeSet,
} from "./change-set/change-set-use-cases";
import { aReviewedDeck } from "./change-set/testing/a-reviewed-deck";
import type { SeedRow } from "./change-set/testing/change-set-store-contract";
import {
  planSubstitute,
  type SubstituteOrder,
  type SubstituteSources,
} from "./substitute-change-set";
import { newDeckCard } from "./testing/deck-repository-contract";

const DRAW = "Draw three cards.";
const INSIGHT = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000001",
  name: "Insight",
  type_line: "Sorcery",
  oracle_text: "Draw four cards.",
  legalities: { commander: "legal" },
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
const STUDY = row("Study", {
  typeLine: "Enchantment",
  oracleText: DRAW,
  category: "draw",
  notes: "Best draw",
  scryfallId: "an-old-printing",
  printingSource: "explicit",
  price: 40,
});

const aDeck = (
  cards: readonly SeedRow[] = [BOSS, STUDY],
  overrides: Partial<ReviewedDeck> = {}
) => aReviewedDeck(cards, overrides);

const sourcesWith = (
  card: ScryfallCard = INSIGHT,
  overrides: Partial<SubstituteSources> = {}
): SubstituteSources => ({
  ownedPrintings: (ids) => Promise.resolve(new Set(ids)),
  cardsById: () => Promise.resolve([card]),
  combosOf: () => Promise.resolve([]),
  ...overrides,
});

const ORDER: SubstituteOrder = {
  cardId: "row-Study",
  scryfallId: INSIGHT.id,
};
const REFUSED = { kind: "refused", items: [INSIGHT.id] };

const plan = (
  deck = aDeck(),
  sources = sourcesWith(),
  order: SubstituteOrder = ORDER
) => planSubstitute(deck, order, sources);

describe("the rows of a swap", () => {
  it("put the owned card in, and the replaced one in Considering with its printing and its note", async () => {
    const { oracleText, typeLine, category, scryfallId, price } = STUDY;

    expect(await plan()).toMatchObject({
      kind: "ready",
      edit: {
        removeCardIds: ["row-Study"],
        quantityChanges: [],
        addCards: [
          {
            name: "Study",
            quantity: 1,
            zone: "maybeboard",
            notes: "Best draw",
            printingSource: "explicit",
            oracleText,
            typeLine,
            category,
            scryfallId,
            price,
          },
          {
            name: "Insight",
            scryfallId: INSIGHT.id,
            quantity: 1,
            zone: "main",
            printingSource: "owned",
          },
        ],
      },
    });
  });

  it("take one copy out of a card the deck holds several of", async () => {
    const deck = aDeck([BOSS, { ...STUDY, quantity: 3 }]);

    expect(await plan(deck)).toMatchObject({
      edit: {
        removeCardIds: [],
        quantityChanges: [{ cardId: "row-Study", quantity: 2 }],
        addCards: [{ name: "Study", quantity: 1 }, { name: "Insight" }],
      },
    });
  });

  it.each([
    ["no second row", null, ["Insight"]],
    ["a second row, for its note", "Best draw", ["Study", "Insight"]],
  ])("give a card already in Considering %s", async (_case, notes, names) => {
    const { cards, ...deck } = aDeck([BOSS, { ...STUDY, notes }]);
    const [boss, study] = cards;
    if (boss === undefined || study === undefined) throw new Error("No deck");
    const idea = { ...study, id: "idea", zone: "maybeboard", notes: null };

    const planned = await plan({ ...deck, cards: [boss, study, idea] });

    expect(planned).toMatchObject({
      edit: { addCards: names.map((name) => ({ name })) },
    });
  });

  it("are taken back in one, the replaced row exactly as it was", async () => {
    const before = aDeck();
    const store = inMemoryChangeSetStore(before);
    const applied = await applyChangeSet(
      {
        deckId: before.id,
        kind: "substitute",
        reviewedVersion: before.version,
        ruleVersion: 1,
        inputsHash: "hash",
        snapshotName: "Before swap",
        plan,
      },
      store
    );
    if (!("changeSet" in applied)) throw new Error("Not applied");
    const { id, appliedVersion } = applied.changeSet;
    const swapped = await store.readDeck(before.id);
    expect(swapped?.cards.map(({ name, zone }) => `${name} ${zone}`)).toEqual([
      "Boss main",
      "Study maybeboard",
      "Insight main",
    ]);

    const undone = await revertChangeSet(
      { deckId: before.id, changeSetId: id, expectedVersion: appliedVersion },
      store
    );

    expect(undone).toEqual({ kind: "reverted", kept: [] });
    expect((await store.readDeck(before.id))?.cards).toEqual(before.cards);
  });
});

describe("a swap that no longer fits is refused", () => {
  it("when the substitute left the collection, and asks Scryfall nothing", async () => {
    const cardsById = vi.fn();
    const sources = sourcesWith(INSIGHT, {
      ownedPrintings: () => Promise.resolve(new Set()),
      cardsById,
    });

    expect(await plan(aDeck(), sources)).toEqual(REFUSED);
    expect(cardsById).not.toHaveBeenCalled();
  });

  it.each<[string, Partial<ScryfallCard>]>([
    ["is banned (CR 903.5)", { legalities: { commander: "banned" } }],
    ["is outside the colour identity (CR 903.5c)", { color_identity: ["R"] }],
    ["does none of the replaced card's jobs", { oracle_text: "{T}: Add {C}." }],
    ["is the replaced card itself", { name: "Study" }],
  ])("when it %s", async (_case, overrides) => {
    const sources = sourcesWith({ ...INSIGHT, ...overrides });

    expect(await plan(aDeck(), sources)).toEqual(REFUSED);
  });

  it("when the deck holds it already (CR 903.5b)", async () => {
    const deck = aDeck([BOSS, STUDY, row("Insight", { zone: "sideboard" })]);

    expect(await plan(deck)).toEqual(REFUSED);
  });

  it("when it is a Game Changer past the bracket's limit, unless it replaces one", async () => {
    const changers = ["Uno", "Dos", "Tres"].map((name) =>
      row(name, { isGameChanger: true })
    );
    const sources = sourcesWith({ ...INSIGHT, game_changer: true });

    expect(await plan(aDeck([BOSS, STUDY, ...changers]), sources)).toEqual(
      REFUSED
    );
    expect(
      await plan(
        aDeck([
          BOSS,
          { ...STUDY, isGameChanger: true },
          ...changers.slice(0, 2),
        ]),
        sources
      )
    ).toMatchObject({ kind: "ready" });
  });

  it("when it finishes a two-card combo below Bracket 4, but not when the lookup fails", async () => {
    const deck = aDeck([BOSS, STUDY, row("Oracle")]);
    const answering = (
      combos: Awaited<ReturnType<SubstituteSources["combosOf"]>>
    ) => sourcesWith(INSIGHT, { combosOf: () => Promise.resolve(combos) });
    const pair = [{ cards: ["Oracle", "Insight"], isInfinite: true }];

    expect(await plan(deck, answering(pair))).toEqual(REFUSED);
    expect(await plan(deck, answering(null))).toMatchObject({ kind: "ready" });
  });

  it("when Scryfall gives no data to judge it with, which may be tried again", async () => {
    const sources = sourcesWith(INSIGHT, {
      cardsById: () => Promise.resolve([]),
    });

    expect(await plan(aDeck(), sources)).toEqual({
      kind: "noData",
      items: [INSIGHT.id],
    });
  });

  it.each<[string, ReviewedDeck, string]>([
    ["no row of the deck", aDeck(), "gone"],
    ["the commander", aDeck(), "row-Boss"],
    [
      "the companion",
      aDeck([BOSS, { ...STUDY, category: "companion" }]),
      "row-Study",
    ],
    [
      "a card in Considering",
      aDeck([BOSS, { ...STUDY, zone: "maybeboard" }]),
      "row-Study",
    ],
    [
      "a card of another format",
      aDeck(undefined, { format: "modern" }),
      "row-Study",
    ],
    ["a card of a deck without a commander", aDeck([STUDY]), "row-Study"],
  ])("when it would replace %s", async (_case, deck, cardId) => {
    expect(await plan(deck, sourcesWith(), { ...ORDER, cardId })).toEqual({
      kind: "refused",
      items: [],
    });
  });
});
