/** No proposed card finishes a two-card combo below Bracket 4 (I-76 slice 6, requirements 1.4 and 4.3). */
import { describe, expect, it } from "vitest";
import type { BracketLevel } from "@/lib/constants/brackets";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  proposeWithoutCombos,
  type CombosOfList,
} from "./completion-combo-guard";
import type { CompletionCandidate } from "./propose-completion";

const deck = aDeck({
  commander: aDeckCard({ id: "commander", name: "Boss" }),
  cards: [
    aDeckCard({
      id: "land",
      name: "Wastes",
      typeLine: "Basic Land",
      quantity: 36,
    }),
    aDeckCard({ id: "oracle", name: "Oracle", typeLine: "Creature" }),
    aDeckCard({ id: "pact", name: "Pact", typeLine: "Creature" }),
    aDeckCard({ id: "idea", name: "Idea", zone: "maybeboard" }),
  ],
});

/** An owned card that makes mana. */
const stone = (name: string): CompletionCandidate => ({
  card: aScryfallCard({
    id: name,
    name,
    type_line: "Artifact",
    oracle_text: "{T}: Add {C}.",
    cmc: 3,
    legalities: { commander: "legal" },
  }),
  availability: "ownedMayBeInAnotherDeck",
});

/** Combos of two or more cards: an answer holds those whose cards are all in the list. */
function knows(
  ...known: readonly { cards: readonly string[]; isInfinite?: boolean }[]
) {
  const asked: (readonly string[])[] = [];
  const combosOf: CombosOfList = ({ commanders, main }) => {
    const names = [...commanders, ...main];
    asked.push(names);
    return Promise.resolve(
      known
        .filter(({ cards }) =>
          cards.every((card) =>
            names.some((name) => name.split(" // ")[0] === card)
          )
        )
        .map(({ cards, isInfinite = true }) => ({ cards, isInfinite }))
    );
  };
  return { asked, combosOf };
}

const propose = (
  names: readonly string[],
  combosOf: CombosOfList,
  bracket: BracketLevel = 2
) => proposeWithoutCombos({ deck, bracket, pool: names.map(stone) }, combosOf);

const namesOf = ({
  proposal,
}: Awaited<ReturnType<typeof proposeWithoutCombos>>) =>
  proposal.lines.map(({ card }) => card.name);

describe("a proposal below Bracket 4", () => {
  it("holds back the card that makes a two-card combo with the deck, and names the pair", async () => {
    const result = await propose(
      ["Abe", "Zed"],
      knows({ cards: ["Oracle", "Abe"] }).combosOf
    );

    expect(namesOf(result)).toEqual(["Zed"]);
    expect(result.combos).toEqual({
      state: "checked",
      heldBack: [{ name: "Abe", with: "Oracle" }],
    });
  });

  it("counts the commander as a card of the deck", async () => {
    const result = await propose(
      ["Abe"],
      knows({ cards: ["Boss", "Abe"] }).combosOf
    );

    expect(result.combos).toMatchObject({
      heldBack: [{ name: "Abe", with: "Boss" }],
    });
  });

  it("holds back the later of two proposed cards that combo together", async () => {
    const result = await propose(
      ["Abe", "Zed"],
      knows({ cards: ["Zed", "Abe"] }).combosOf
    );

    expect(namesOf(result)).toEqual(["Abe"]);
    expect(result.combos).toMatchObject({
      heldBack: [{ name: "Zed", with: "Abe" }],
    });
  });

  it("checks the replacements too", async () => {
    const pool = Array.from({ length: 10 }, (_, index) => `Stone ${index}`);
    const { asked, combosOf } = knows(
      { cards: ["Oracle", "Stone 0"] },
      { cards: ["Oracle", "Stone 9"] }
    );

    const result = await propose(pool, combosOf);

    expect(namesOf(result)).toEqual(pool.slice(1, 9));
    expect(asked).toHaveLength(3);
    expect(result.combos).toMatchObject({ state: "checked" });
  });

  it("knows a two-faced card by its front face", async () => {
    const result = await propose(
      ["Abe // Other"],
      knows({ cards: ["Oracle", "Abe"] }).combosOf
    );

    expect(namesOf(result)).toEqual([]);
  });

  it.each([
    ["a combo the deck already holds", { cards: ["Oracle", "Pact"] }],
    ["a combo of three cards", { cards: ["Oracle", "Pact", "Abe"] }],
    [
      "a two-card result that is not infinite",
      { cards: ["Oracle", "Abe"], isInfinite: false },
    ],
  ])("leaves the proposal alone for %s", async (_case, combo) => {
    const result = await propose(["Abe"], knows(combo).combosOf);

    expect(namesOf(result)).toEqual(["Abe"]);
    expect(result.combos).toEqual({ state: "checked", heldBack: [] });
  });

  it("looks up the cards played, not the ones under consideration", async () => {
    const { asked, combosOf } = knows();

    await propose(["Abe"], combosOf);

    expect(asked).toEqual([["Boss", "Wastes", "Oracle", "Pact", "Abe"]]);
  });

  it("says combos were not checked when the lookup fails, and still proposes", async () => {
    const result = await propose(["Abe"], () => Promise.resolve(null));

    expect(namesOf(result)).toEqual(["Abe"]);
    expect(result.combos).toEqual({ state: "notChecked", heldBack: [] });
  });

  it("stops after three lookups and says the last proposal was not checked", async () => {
    const pool = Array.from(
      { length: 14 },
      (_, index) => `Stone ${String(index).padStart(2, "0")}`
    );
    const { asked, combosOf } = knows(
      ...pool.map((name) => ({ cards: ["Oracle", name] }))
    );
    // One pair an answer, so each round finds a new one.
    const oneAtATime: CombosOfList = async (list) =>
      (await combosOf(list))?.slice(0, 1) ?? null;

    const result = await propose(pool, oneAtATime);

    expect(asked).toHaveLength(3);
    expect(result.combos.state).toBe("notChecked");
    expect(result.combos.heldBack).toHaveLength(3);
  });

  it("asks nothing when it proposes nothing", async () => {
    const { asked, combosOf } = knows();

    const result = await propose([], combosOf);

    expect(asked).toEqual([]);
    expect(result.combos).toEqual({ state: "checked", heldBack: [] });
  });
});

describe("the alternatives of a proposal below Bracket 4", () => {
  /** Nine rocks fill the job; the next ones are the alternatives of all nine slots. */
  const rocks = Array.from({ length: 12 }, (_, index) => `Stone ${10 + index}`);
  const alternativesOf = ({
    proposal,
  }: Awaited<ReturnType<typeof proposeWithoutCombos>>) =>
    proposal.lines.map(({ alternatives }) =>
      alternatives.map(({ card }) => card.name)
    );
  const inEverySlot = (names: readonly string[]) =>
    Array.from({ length: 9 }, () => names);

  it.each([
    ["a card of the deck", ["Stone 20", "Oracle"]],
    ["a proposed card", ["Stone 20", "Stone 10"]],
    ["a better-ranked alternative", ["Stone 20", "Stone 19"]],
  ])(
    "leave out, in every slot, one that makes a two-card combo with %s",
    async (_case, cards) => {
      const result = await propose(rocks, knows({ cards }).combosOf);

      expect(namesOf(result)).toEqual(rocks.slice(0, 9));
      expect(alternativesOf(result)).toEqual(
        inEverySlot(["Stone 19", "Stone 21"])
      );
      expect(result.combos).toEqual({ state: "checked", heldBack: [] });
    }
  );

  it("are looked up once, all together, after the proposed cards", async () => {
    const { asked, combosOf } = knows();

    await propose(rocks, combosOf);

    const played = ["Boss", "Wastes", "Oracle", "Pact"];
    expect(asked).toEqual([
      [...played, ...rocks.slice(0, 9)],
      [...played, ...rocks],
    ]);
  });

  it("say combos were not checked when only their lookup fails, and are still offered", async () => {
    const { asked, combosOf } = knows();
    const failsSecond: CombosOfList = async (list) => {
      const combos = await combosOf(list);
      return asked.length === 2 ? null : combos;
    };

    const result = await propose(rocks, failsSecond);

    expect(alternativesOf(result)).toEqual(inEverySlot(rocks.slice(9)));
    expect(result.combos).toEqual({ state: "notChecked", heldBack: [] });
  });

  it("are not looked up when the proposed cards could not be", async () => {
    let lookups = 0;
    const fails: CombosOfList = () => {
      lookups += 1;
      return Promise.resolve(null);
    };

    const result = await propose(rocks, fails);

    expect(lookups).toBe(1);
    expect(result.combos.state).toBe("notChecked");
  });
});

it("allows combos at Bracket 4 without asking", async () => {
  const { asked, combosOf } = knows({ cards: ["Oracle", "Abe"] });

  const result = await propose(["Abe"], combosOf, 4);

  expect(namesOf(result)).toEqual(["Abe"]);
  expect(asked).toEqual([]);
  expect(result.combos).toEqual({ state: "allowed", heldBack: [] });
});
