/**
 * Owned cards that do the job of one card the player lacks (I-76 slice 10, requirements 9.1, 9.2 and
 * 9.4). Sociable: the real roles, legality, ranking and combo rule; only the combo lookup is stood in
 * for.
 */
import { describe, expect, it } from "vitest";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { CombosOfList } from "./completion-combo-guard";
import type { CompletionCandidate } from "./propose-completion";
import { proposeSubstitutes, withoutOneCopy } from "./propose-substitute";
import type { Deck, DeckCard } from "./types";

const RAMP = "{T}: Add {C}.";
const DRAW = "Draw three cards.";
const TUTOR =
  "Search your library for a card, put it into your hand, then shuffle.";

const STUDY = aDeckCard({
  id: "study",
  name: "Study",
  typeLine: "Enchantment",
  oracleText: DRAW,
  cmc: 3,
});

const deckWith = (
  missing: DeckCard = STUDY,
  overrides: Partial<Deck> = {},
  others: readonly DeckCard[] = []
): Deck =>
  aDeck({
    commander: aDeckCard({ id: "boss", name: "Boss", colorIdentity: ["U"] }),
    targetBracket: 2,
    cards: [missing, ...others],
    ...overrides,
  });

/** A legal, colourless, owned instant with this text. */
const owned = (
  name: string,
  oracle_text: string,
  overrides: Partial<ScryfallCard> = {}
): CompletionCandidate => ({
  card: aScryfallCard({
    id: name,
    name,
    oracle_text,
    type_line: "Instant",
    cmc: 3,
    legalities: { commander: "legal" },
    ...overrides,
  }),
  availability: "ownedMayBeInAnotherDeck",
});

const NO_COMBO: CombosOfList = () => Promise.resolve([]);

interface Asked {
  readonly missing?: DeckCard;
  readonly deck?: Deck;
  readonly combosOf?: CombosOfList;
}

const propose = (
  pool: readonly CompletionCandidate[],
  { missing = STUDY, deck = deckWith(missing), combosOf = NO_COMBO }: Asked = {}
) => proposeSubstitutes({ deck, missing, pool }, combosOf);

const namesOf = async (
  pool: readonly CompletionCandidate[],
  asked?: Asked
): Promise<readonly string[]> =>
  (await propose(pool, asked)).proposal.substitutes.map(
    ({ card }) => card.name
  );

describe("the owned cards that do the same job", () => {
  it("are proposed with the job both cards do, each by its own text", async () => {
    const { proposal } = await propose([
      owned("Insight", "Draw four cards."),
      owned("Stone", RAMP),
    ]);

    expect(proposal.jobs).toEqual([{ role: "cardDraw", line: DRAW }]);
    expect(proposal.substitutes).toMatchObject([
      {
        card: { name: "Insight" },
        availability: "ownedMayBeInAnotherDeck",
        sharedJobs: [{ role: "cardDraw", line: "Draw four cards." }],
      },
    ]);
  });

  it("never include the card itself, whatever its printing", async () => {
    expect(await namesOf([owned("Study", DRAW)])).toEqual([]);
  });

  it("are the three best at most", async () => {
    const pool = ["D", "B", "C", "A"].map((name) => owned(name, DRAW));

    expect(await namesOf(pool)).toEqual(["A", "B", "C"]);
  });

  it("start with the ones that share the most jobs, then the completion's own order", async () => {
    const missing = { ...STUDY, oracleText: `${DRAW}\n${TUTOR}` };
    const considered: CompletionCandidate = {
      ...owned("Considered", DRAW),
      availability: "considering",
    };

    expect(
      await namesOf(
        [owned("Plain", DRAW), considered, owned("Zeal", `${DRAW}\n${TUTOR}`)],
        { missing }
      )
    ).toEqual(["Zeal", "Considered", "Plain"]);
  });

  it("do not count a job that is of no use in this deck", async () => {
    const missing = {
      ...STUDY,
      oracleText: "Red spells you cast cost {1} less to cast.",
    };

    const { proposal } = await propose([owned("Stone", RAMP)], { missing });

    expect(proposal).toMatchObject({ jobs: [], substitutes: [] });
  });

  it("are none for a land, whose job the mana base owns", async () => {
    const missing = { ...STUDY, typeLine: "Land", oracleText: RAMP };

    expect(await namesOf([owned("Stone", RAMP)], { missing })).toEqual([]);
  });
});

describe("the mana value (9.1)", () => {
  it.each([
    [1, ["Close"]],
    [2, ["Close", "Other"]],
    [4, ["Close", "Other"]],
    [5, ["Close"]],
  ])(
    "is within one of the replaced card's: %i beside 3",
    async (cmc, names) => {
      const pool = [owned("Other", DRAW, { cmc }), owned("Close", DRAW)];

      expect(await namesOf(pool)).toEqual(names);
    }
  );

  it("is open when no legal card is within one", async () => {
    const pool = [
      owned("Far", DRAW, { cmc: 7 }),
      owned("Banned", DRAW, { legalities: { commander: "banned" } }),
    ];

    expect(await namesOf(pool)).toEqual(["Far"]);
  });
});

describe("the rules of the deck (group 4)", () => {
  it.each<[string, Partial<ScryfallCard>]>([
    ["banned", { legalities: { commander: "banned" } }],
    ["outside the colour identity (CR 903.5c)", { color_identity: ["R"] }],
    ["a Game Changer at Bracket 2", { game_changer: true }],
  ])("keep out a card that is %s", async (_case, overrides) => {
    expect(await namesOf([owned("Misfit", DRAW, overrides)])).toEqual([]);
  });

  it("keep out a card the deck already holds (CR 903.5b)", async () => {
    const deck = deckWith(STUDY, {}, [aDeckCard({ id: "i", name: "Insight" })]);

    expect(await namesOf([owned("Insight", DRAW)], { deck })).toEqual([]);
  });

  it("count the place the replaced Game Changer leaves", async () => {
    const changer = (name: string) =>
      aDeckCard({ id: name, name, isGameChanger: true });
    const missing = { ...STUDY, isGameChanger: true };
    const deck = deckWith(missing, { targetBracket: 3 }, [
      changer("One"),
      changer("Two"),
    ]);

    expect(
      await namesOf([owned("Change", DRAW, { game_changer: true })], {
        missing,
        deck,
      })
    ).toEqual(["Change"]);
  });

  it("are told when they keep out the only cards that do the job", async () => {
    const { proposal } = await propose([
      owned("Change", DRAW, { game_changer: true }),
      owned("Stone", RAMP, { game_changer: true }),
    ]);

    expect(proposal).toMatchObject({
      substitutes: [],
      drops: {
        total: 1,
        shown: [
          { name: "Change", reason: { rule: "gameChangerLimit", limit: 0 } },
        ],
      },
    });
  });
});

describe("two-card infinite combos (4.3)", () => {
  const ORACLE = aDeckCard({ id: "oracle", name: "Oracle" });
  const deck = deckWith(STUDY, {}, [ORACLE]);
  /** Commander Spellbook's answer for the pairs both of whose cards are in the list. */
  const knows = (...pairs: readonly (readonly string[])[]) => {
    const asked: (readonly string[])[] = [];
    const combosOf: CombosOfList = ({ commanders, main }) => {
      asked.push(main);
      return Promise.resolve(
        pairs
          .filter((pair) =>
            pair.every((name) => [...commanders, ...main].includes(name))
          )
          .map((cards) => ({ cards, isInfinite: true }))
      );
    };
    return { asked, combosOf };
  };

  it("hold a card back below Bracket 4, name the pair, and let the next one in", async () => {
    const { combosOf, asked } = knows(["A", "Oracle"]);
    const pool = ["A", "B", "C", "D"].map((name) => owned(name, DRAW));

    const { proposal, combos } = await propose(pool, { deck, combosOf });

    expect(proposal.substitutes.map(({ card }) => card.name)).toEqual([
      "B",
      "C",
      "D",
    ]);
    expect(combos).toEqual({
      state: "checked",
      heldBack: [{ name: "A", with: "Oracle" }],
    });
    expect(proposal.drops.shown).toMatchObject([
      { name: "A", reason: { rule: "twoCardCombo", with: "Oracle" } },
    ]);
    // The replaced card leaves the deck, so a pair with it is no combo.
    expect(asked[0]).toEqual(["Oracle", "A", "B", "C"]);
  });

  it("leave two substitutes that combo with each other, since only one goes in", async () => {
    const { combosOf } = knows(["A", "B"]);

    expect(
      await namesOf([owned("A", DRAW), owned("B", DRAW)], { deck, combosOf })
    ).toEqual(["A", "B"]);
  });

  it("are not looked up from Bracket 4 on", async () => {
    const { combosOf, asked } = knows(["A", "Oracle"]);
    const { combos } = await propose([owned("A", DRAW)], {
      deck: { ...deck, targetBracket: 4 },
      combosOf,
    });

    expect(combos).toEqual({ state: "allowed", heldBack: [] });
    expect(asked).toEqual([]);
  });

  it("are said to be unchecked when the lookup fails (1.4)", async () => {
    const { proposal, combos } = await propose([owned("A", DRAW)], {
      deck,
      combosOf: () => Promise.resolve(null),
    });

    expect(proposal.substitutes).toHaveLength(1);
    expect(combos.state).toBe("notChecked");
  });

  it("are looked up three times at most", async () => {
    const pool = "ABCDEFGHIJKLMNO".split("").map((name) => owned(name, DRAW));
    const { combosOf, asked } = knows(
      ...pool.map(({ card }) => [card.name, "Oracle"])
    );

    const { combos } = await propose(pool, { deck, combosOf });

    expect(asked).toHaveLength(3);
    expect(combos.state).toBe("notChecked");
  });
});

describe("the deck without one copy", () => {
  it("loses the row, or one copy of a card it may hold several of", () => {
    const rats = aDeckCard({ id: "rats", name: "Rats", quantity: 3 });
    const deck = deckWith(STUDY, {}, [rats]);

    expect(withoutOneCopy(deck, "study").cards).toEqual([rats]);
    expect(withoutOneCopy(deck, "rats").cards).toEqual([
      STUDY,
      { ...rats, quantity: 2 },
    ]);
  });
});
