/**
 * The Mana base check counts Karsten's partial sources in each colour's sources now, each kind on
 * its own line, at his published weights (I-58 requirement 3.5), and keeps 3.6's one-mana driver
 * rule and 3.9's `notChecked` flag.
 */
import { describe, expect, it } from "vitest";

import type { ScryfallCard } from "@/lib/scryfall/types";

import type { LandSources } from "./colour-land-sources";
import { countColourSourcesNow } from "./colour-sources-now";
import { addedRow, KAZUULS_FURY } from "./fixtures/land-shape-cards";
import { aManaBaseDeck } from "./fixtures/mana-base-deck";
import {
  buildManaBaseCheck,
  type ManaBaseCheck,
} from "./mana-base-check";
import type { DeckCard } from "./types";

/** The check of a Commander deck, or a failed test when the deck was not modelled. */
function commanderCheck(check: ManaBaseCheck) {
  if (check.kind !== "commander") throw new Error("not a Commander check");
  return check;
}

/** A Scryfall card with the fields Deck Lab's rules read. */
function aCard(
  card: Pick<
    ScryfallCard,
    "name" | "type_line" | "mana_cost" | "cmc" | "oracle_text"
  >
): ScryfallCard {
  return {
    id: `scry-${card.name}`,
    layout: "normal",
    color_identity: [],
    ...card,
  };
}

/** A green spell of the given cost, to set green's driver. */
function aGreenDriver(name: string, manaCost: string, cmc: number): DeckCard {
  return addedRow(
    aCard({
      name,
      type_line: "Sorcery",
      mana_cost: manaCost,
      cmc,
      oracle_text: "You gain 1 life.",
    }),
    { id: `row-${name}` }
  );
}

const FELLWAR_STONE = aCard({
  name: "Fellwar Stone",
  type_line: "Artifact",
  mana_cost: "{2}",
  cmc: 2,
  oracle_text:
    "{T}: Add one mana of any color that a land an opponent controls could produce.",
});

/** The green line of the check of the mana base deck with extra main-deck rows. */
function greenOf(...extra: readonly DeckCard[]) {
  const deck = aManaBaseDeck();
  deck.cards.push(...extra);
  const check = commanderCheck(
    buildManaBaseCheck({ deck, averageManaValue: 2 })
  );
  const { landSources, partialSources: partial } = countColourSourcesNow(
    check.sourcesNowInput
  );
  const green = partial.colours.find((line) => line.colour === "G");
  if (!green) throw new Error("no green line");
  return { check, landSources, partial, green };
}

/** Green's land sources now, found by colour. */
function greenLandsOf(landSources: LandSources) {
  const lands = landSources.colours.find((line) => line.colour === "G");
  if (!lands) throw new Error("no green land sources");
  return lands;
}

/** A red spell of the given cost, to set red's driver. */
function aRedDriver(name: string, manaCost: string, cmc: number): DeckCard {
  return addedRow(
    aCard({
      name,
      type_line: "Instant",
      mana_cost: manaCost,
      cmc,
      oracle_text: "It deals 1 damage to any target.",
    }),
    { id: `row-${name}` }
  );
}

/** The red line of the check of the mana base deck with extra main-deck rows. */
function redOf(...extra: readonly DeckCard[]) {
  const { partial } = greenOf(...extra);
  const red = partial.colours.find((line) => line.colour === "R");
  if (!red) throw new Error("no red line");
  return red;
}

describe("buildManaBaseCheck: partial sources (I-58 requirement 3.5)", () => {
  it("counts a Signet 0.75, a dork 0.5 and two-mana land ramp 0.75 toward a three-drop driver", () => {
    const { landSources, green } = greenOf(
      aGreenDriver("Kodama's Reach Variant", "{1}{G}{G}", 3)
    );

    expect(green.lines).toEqual([
      {
        kind: "signet",
        copies: 1,
        weight: 0.75,
        names: ["Arcane Signet"],
        status: { kind: "counted", sources: 0.75 },
      },
      {
        kind: "manaDork",
        copies: 1,
        weight: 0.5,
        names: ["Llanowar Elves"],
        status: { kind: "counted", sources: 0.5 },
      },
      {
        kind: "twoManaLandRamp",
        copies: 1,
        weight: 0.75,
        names: ["Rampant Growth"],
        status: { kind: "counted", sources: 0.75 },
      },
    ]);
    expect(greenLandsOf(landSources).lands).toBe(34);
    expect(green.total).toBe(36);
  });

  it("lists a Signet and two-mana land ramp toward a two-drop driver but counts only the dork", () => {
    const { green } = greenOf(aGreenDriver("Twin Growth", "{G}{G}", 2));

    expect(green.lines.map((line) => [line.kind, line.status])).toEqual([
      ["signet", { kind: "not-counted", reason: "mana-value-3-or-more" }],
      ["manaDork", { kind: "counted", sources: 0.5 }],
      [
        "twoManaLandRamp",
        { kind: "not-counted", reason: "mana-value-3-or-more" },
      ],
    ]);
    expect(green.total).toBe(34.5);
  });

  it("keeps a dork out of a one-mana driver, which counts untapped sources only (3.6)", () => {
    const { check, landSources, green } = greenOf();

    expect(
      check.sourceTargets.colours.find((line) => line.colour === "G")?.target
        .driver.name
    ).toBe("Llanowar Elves");
    expect(green.lines.map((line) => [line.kind, line.status])).toEqual([
      ["signet", { kind: "not-counted", reason: "mana-value-3-or-more" }],
      ["manaDork", { kind: "not-counted", reason: "one-mana-driver" }],
      [
        "twoManaLandRamp",
        { kind: "not-counted", reason: "mana-value-3-or-more" },
      ],
    ]);
    const lands = greenLandsOf(landSources);
    expect(green.total).toBe(lands.lands - lands.tapped);
  });

  it("counts a spell that can be a land at its source weight, once, in the colour its land makes", () => {
    const { landSources, partial } = greenOf(
      aGreenDriver("Kodama's Reach Variant", "{1}{G}{G}", 3),
      addedRow(
        aCard({
          name: "Fireball Variant",
          type_line: "Sorcery",
          mana_cost: "{3}{R}{R}",
          cmc: 5,
          oracle_text: "It deals 5 damage to any target.",
        }),
        { id: "row-red-driver" }
      )
    );
    const red = partial.colours.find((line) => line.colour === "R");

    expect(red?.lines).toEqual([
      {
        kind: "spellThatCanBeALand",
        copies: 1,
        weight: 0.8,
        names: ["Shatterskull Smashing // Shatterskull, the Hammer Pass"],
        status: { kind: "counted", sources: 0.8 },
      },
    ]);
    expect(landSources.colours.find((l) => l.colour === "R")?.lands).toBe(0);
    expect(red?.total).toBe(0.8);
  });

  it("adds nothing to green for a card that makes only red", () => {
    const { green } = greenOf(
      aGreenDriver("Kodama's Reach Variant", "{1}{G}{G}", 3)
    );

    expect(green.lines.map((line) => line.kind)).not.toContain(
      "spellThatCanBeALand"
    );
  });

  it("flags Fellwar Stone as depending on the opponents and adds it to no colour", () => {
    const { partial, green } = greenOf(
      aGreenDriver("Kodama's Reach Variant", "{1}{G}{G}", 3),
      addedRow(FELLWAR_STONE, { id: "row-fellwar" })
    );

    expect(partial.notChecked).toEqual(["Fellwar Stone"]);
    expect(green.lines.flatMap((line) => line.names)).not.toContain(
      "Fellwar Stone"
    );
    expect(green.total).toBe(36);
  });

  it("counts only the untapped spells that can be lands toward a one-mana driver (3.6)", () => {
    const red = redOf(
      aRedDriver("Spark Variant", "{R}", 1),
      addedRow(KAZUULS_FURY, { id: "row-kazuul" })
    );

    expect(red.lines).toEqual([
      {
        kind: "spellThatCanBeALand",
        copies: 2,
        weight: 0.8,
        names: [
          "Kazuul's Fury // Kazuul's Cliffs",
          "Shatterskull Smashing // Shatterskull, the Hammer Pass",
        ],
        status: { kind: "untapped-only", untapped: 1, sources: 0.8 },
      },
    ]);
    expect(red.total).toBe(0.8);
  });

  it("adds nothing toward a one-mana driver for an untapped land that cannot be the first land (3.8)", () => {
    // Oracle text read on Scryfall, 2026-12-20.
    const darigaazsCaldera = aCard({
      name: "Darigaaz's Caldera",
      type_line: "Land — Lair",
      mana_cost: "",
      cmc: 0,
      oracle_text:
        "When this land enters, sacrifice it unless you return a non-Lair land you control to its owner's hand.\n{T}: Add {B}, {R}, or {G}.",
    });
    const spark = aRedDriver("Spark Variant", "{R}", 1);

    const red = redOf(spark, addedRow(darigaazsCaldera, { id: "row-lair" }));

    expect(red.total).toBe(redOf(spark).total);
  });

  it("counts every copy toward a one-mana driver when every spell that can be a land enters untapped (3.6)", () => {
    const red = redOf(aRedDriver("Spark Variant", "{R}", 1));

    expect(red.lines.map((line) => line.status)).toEqual([
      { kind: "counted", sources: 0.8 },
    ]);
  });

  it("does not count a spell that can be a land whose land enters tapped toward a one-mana driver (3.6)", () => {
    const deck = aManaBaseDeck();
    deck.cards = deck.cards.filter((row) => row.id !== "row-shatterskull");
    deck.cards.push(
      aRedDriver("Spark Variant", "{R}", 1),
      addedRow(KAZUULS_FURY, { id: "row-kazuul" })
    );
    const check = commanderCheck(
      buildManaBaseCheck({ deck, averageManaValue: 2 })
    );
    const red = countColourSourcesNow(
      check.sourcesNowInput
    ).partialSources.colours.find((line) => line.colour === "R");

    expect(red?.lines.map((line) => line.status)).toEqual([
      { kind: "not-counted", reason: "one-mana-driver" },
    ]);
    expect(red?.total).toBe(0);
  });

  it("counts a two-mana rock of any colour as a Signet in every colour, and leaves out a three-mana rock and three-mana land ramp", () => {
    const { partial, green } = greenOf(
      aGreenDriver("Kodama's Reach Variant", "{1}{G}{G}", 3),
      aRedDriver("Lava Variant", "{2}{R}", 3),
      addedRow(
        aCard({
          name: "Prism Variant",
          type_line: "Artifact",
          mana_cost: "{2}",
          cmc: 2,
          oracle_text: "{T}: Add one mana of any color.",
        }),
        { id: "row-prism" }
      ),
      addedRow(
        aCard({
          name: "Emerald Rock Variant",
          type_line: "Artifact",
          mana_cost: "{3}",
          cmc: 3,
          oracle_text: "{T}: Add {G}.",
        }),
        { id: "row-emerald-rock" }
      )
    );
    const red = partial.colours.find((line) => line.colour === "R");

    expect(green.lines.slice(0, 1)).toEqual([
      {
        kind: "signet",
        copies: 2,
        weight: 0.75,
        names: ["Arcane Signet", "Prism Variant"],
        status: { kind: "counted", sources: 1.5 },
      },
    ]);
    expect(
      green.lines.find((line) => line.kind === "twoManaLandRamp")?.names
    ).toEqual(["Rampant Growth"]);
    expect(green.lines.flatMap((line) => line.names)).not.toContain(
      "Emerald Rock Variant"
    );
    expect(red?.lines.find((line) => line.kind === "signet")?.names).toEqual([
      "Prism Variant",
    ]);
  });
});
