/**
 * What a player ticks to give changes of a build to the main build (I-55 5.1): changes that only make sense
 * together are one choice.
 */
import { describe, expect, it } from "vitest";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { buildCardOf, changesBetween } from "./build-rows";
import { promotionChoices } from "./promotion-choices";

const card = (name: string, facts: Parameters<typeof newDeckCard>[1] = {}) =>
  buildCardOf(newDeckCard(name, { typeLine: "Artifact", ...facts }));
const legend = (name: string, facts: Parameters<typeof newDeckCard>[1] = {}) =>
  card(name, { typeLine: "Legendary Creature — Human", ...facts });

const placesOf = (
  main: readonly ReturnType<typeof card>[],
  build: readonly ReturnType<typeof card>[]
) =>
  promotionChoices({ main, changes: changesBetween(main, build) }).map(
    ({ places }) =>
      places.map((place) =>
        "slot" in place ? place.slot : `${place.name}/${place.zone}`
      )
  );

describe("promotionChoices", () => {
  it("is one choice for each card that differs", () => {
    expect(
      placesOf(
        [card("Sol Ring"), card("Forest", { quantity: 6 })],
        [card("Forest", { quantity: 4 }), card("Arcane Signet")]
      ).toSorted()
    ).toEqual([["Arcane Signet/main"], ["Forest/main"], ["Sol Ring/main"]]);
  });

  it("keeps the two halves of a card that moved together", () => {
    expect(
      placesOf([card("Sol Ring")], [card("Sol Ring", { zone: "sideboard" })])
    ).toEqual([["Sol Ring/main", "Sol Ring/sideboard"]]);
  });

  it("keeps a new commander with the lines it left and the old one went to", () => {
    const [choice, ...others] = placesOf(
      [legend("Atraxa", { isCommander: true }), legend("Edgar"), card("Opt")],
      [legend("Edgar", { isCommander: true }), legend("Atraxa")]
    );

    expect(choice.toSorted()).toEqual([
      "Atraxa/main",
      "Edgar/main",
      "commander",
    ]);
    expect(others).toEqual([["Opt/main"]]);
  });

  it("joins two groups that a later change links", () => {
    const main = [
      legend("Tymna", { isCommander: true }),
      legend("Thrasios", { isPartner: true }),
    ];
    const swapped = [
      legend("Thrasios", { isCommander: true }),
      legend("Tymna", { isPartner: true }),
    ];

    expect(placesOf(main, swapped)).toEqual([["commander", "partner"]]);
  });

  it("joins a slot that shares one of its two cards with another", () => {
    const main = [
      legend("Tymna", { isCommander: true }),
      legend("Thrasios", { isPartner: true }),
    ];
    const moved = [
      legend("Thrasios", { isCommander: true }),
      legend("Kraum", { isPartner: true }),
    ];

    expect(placesOf(main, moved)).toEqual([["commander", "partner"]]);
  });

  it("offers neither what the main build has too, nor what waits for a review", () => {
    const before = [card("Sol Ring"), card("Forest", { quantity: 6 })];
    const changes = changesBetween(before, [card("Forest", { quantity: 4 })]);

    expect(
      promotionChoices({ main: [card("Forest", { quantity: 9 })], changes })
    ).toEqual([]);
  });

  it("says what each build has at each place", () => {
    const main = [
      legend("Atraxa", { isCommander: true }),
      card("Forest", { quantity: 6, scryfallId: "old" }),
      card("Opt", { scryfallId: "old" }),
    ];
    const build = [
      legend("Edgar", { isCommander: true }),
      card("Forest", { quantity: 4, scryfallId: "old" }),
      card("Opt", { scryfallId: "new" }),
    ];

    const [slot, forest, opt] = promotionChoices({
      main,
      changes: changesBetween(main, build),
    }).map(({ facts }) => facts);

    expect(slot).toEqual([
      {
        target: "commandSlot",
        slot: "commander",
        main: "Atraxa",
        build: "Edgar",
      },
    ]);
    expect(forest).toEqual([
      {
        target: "line",
        name: "Forest",
        zone: "main",
        main: 6,
        build: 4,
        isOtherPrinting: false,
      },
    ]);
    expect(opt).toMatchObject([{ main: 1, build: 1, isOtherPrinting: true }]);
  });
});
