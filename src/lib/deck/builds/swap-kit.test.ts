/**
 * The cards to carry beside the main build, and what to swap to go from one list to another
 * (I-55 7.4, 7.5, 8.3).
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { rowsInBuild } from "./build-copies";
import { buildCardOf, type BuildCard } from "./build-rows";
import { swapKit, type KitBuild } from "./swap-kit";
import { swapSheet } from "./swap-sheet";
import { randomDeckLists } from "./testing/random-deck-lists";

const card = (name: string, quantity = 1, over: Partial<NewDeckCard> = {}) =>
  buildCardOf(
    newDeckCard(name, { quantity, scryfallId: `id-${name}`, ...over })
  );
const build = (
  name: string,
  cards: readonly BuildCard[],
  assembledSeparately = false
): KitBuild => ({ name, cards, assembledSeparately });

/** The random decks give two leaders one printing id, which no two cards have. */
const withItsOwnPrinting = (row: BuildCard): BuildCard => ({
  ...row,
  scryfallId: `${row.name}/${row.scryfallId}`,
});

/** `3 Forest for Table B2, Budget` */
const kitInWords = (main: readonly BuildCard[], ...builds: KitBuild[]) =>
  swapKit(main, builds).map(
    ({ quantity, card: { name }, builds: names }) =>
      `${quantity} ${name} for ${names.join(", ")}`
  );

describe("swapKit", () => {
  it("counts a card two builds add once, with the copies of the build that needs the most", () => {
    const main = [card("Forest", 6)];

    expect(
      kitInWords(
        main,
        build("Table B2", [card("Forest", 8), card("Opt")]),
        build("Budget", [card("Forest", 9), card("Opt")])
      )
    ).toEqual(["3 Forest for Table B2, Budget", "1 Opt for Table B2, Budget"]);
  });

  it("names only the builds that need copies the main build does not have", () => {
    const main = [card("Forest", 6)];

    expect(
      kitInWords(
        main,
        build("Table B2", [card("Forest", 8)]),
        build("Same", main),
        build("Budget", [card("Forest", 5)])
      )
    ).toEqual(["2 Forest for Table B2"]);
  });

  it("keeps the slot one build gives a card that another only plays", () => {
    const leads = card("Kenrith", 1, {
      isCommander: true,
      category: "commander",
    });

    const kit = swapKit(
      [],
      [build("Table B2", [leads]), build("Budget", [card("Kenrith")])]
    );

    expect(kit.map(({ slot }) => slot)).toEqual(["commander"]);
  });

  it("leaves the cards a list only considers at home, and carries one it takes out of there", () => {
    const considered = (name: string) => card(name, 1, { zone: "maybeboard" });

    expect(
      kitInWords(
        [considered("Opt")],
        build("Table B2", [card("Opt"), considered("Shock")])
      )
    ).toEqual(["1 Opt for Table B2"]);
  });

  it("names the command zone's cards first, with the slot a build gives them", () => {
    const kraum = card("Kraum", 1, {
      isCommander: true,
      category: "commander",
    });

    expect(
      swapKit(
        [],
        [
          build("Budget", [card("Kraum"), card("Forest", 2)]),
          build("Table B2", [kraum]),
        ]
      ).map(({ card: { name }, slot }) => [name, slot])
    ).toEqual([
      ["Kraum", "commander"],
      ["Forest", null],
    ]);
  });

  it("leaves out a build assembled separately, which the player carries whole", () => {
    expect(
      kitInWords(
        [card("Forest", 6)],
        build("Paper", [card("Forest", 9), card("Shock")], true),
        build("Budget", [card("Forest", 7)])
      )
    ).toEqual(["1 Forest for Budget"]);
  });

  it("counts by printing: another printing is a card to carry, and is said to be one", () => {
    const main = [card("Sol Ring", 1, { scryfallId: "old" }), card("Opt")];
    const wanted = [
      card("Sol Ring", 1, { scryfallId: "new" }),
      card("Opt", 2),
      card("Shock"),
    ];

    expect(
      swapKit(main, [build("Bling", wanted)]).map(
        ({ card: { name, scryfallId }, quantity, isOtherPrinting }) =>
          [quantity, name, scryfallId, isOtherPrinting].join("|")
      )
    ).toEqual([
      "1|Opt|id-Opt|false",
      "1|Shock|id-Shock|false",
      "1|Sol Ring|new|true",
    ]);
  });

  it("asks for no copy of a card that only changes place, of one played less, or of one left out", () => {
    const main = [card("Forest", 6), card("Opt"), card("Shock")];
    const wanted = [
      card("Forest", 4),
      card("Opt", 1, { isCommander: true, category: "commander" }),
    ];

    expect(kitInWords(main, build("Table B2", wanted))).toEqual([]);
    expect(kitInWords(main, build("Same", main))).toEqual([]);
    expect(kitInWords(main)).toEqual([]);
  });

  it("adds up the copies of a card a list holds in two places", () => {
    const aside = card("Forest", 3, { zone: "sideboard" });

    expect(
      kitInWords(
        [card("Forest", 2), aside],
        build("Table B2", [card("Forest", 4), aside])
      )
    ).toEqual(["2 Forest for Table B2"]);
  });

  it("holds, for whatever builds, the most copies of a printing any of their sheets puts in", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const drawn = randomDeckLists(seed).lists;
      const main = drawn.main.map(withItsOwnPrinting);
      const lists = drawn.builds.map(({ name, changes }) =>
        build(name, rowsInBuild(drawn.main, changes).map(withItsOwnPrinting))
      );
      const most = new Map<string, number>();
      for (const { cards } of lists) {
        const put = new Map<string, number>();
        for (const line of swapSheet(main, cards).lines) {
          const printing = line.card?.scryfallId ?? "";
          if (line.verb !== "IN") continue;
          put.set(printing, (put.get(printing) ?? 0) + line.quantity);
        }
        for (const [printing, copies] of put) {
          most.set(printing, Math.max(most.get(printing) ?? 0, copies));
        }
      }

      expect(
        new Map(
          swapKit(main, lists).map(({ card: { scryfallId }, quantity }) => [
            scryfallId,
            quantity,
          ])
        )
      ).toEqual(most);
    }
  });
});
