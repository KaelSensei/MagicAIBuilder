// @vitest-environment node
/**
 * One press on a line or a slot of a build (I-55 1.2, 3.3): another zone, a seat in the command
 * zone, the main build's card again. Sociable with the real edit rules, which each press goes
 * through.
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import type { BuildEdit, EditableBuild } from "./build-edit";
import { editTakingBack } from "./build-edit-undo";
import { editBuild } from "./build-edits";
import {
  emptiedSlot,
  followedSlot,
  inSlot,
  movedLine,
  seated,
  slotsOpenTo,
} from "./build-moves";
import { buildCardOf, type BuildCard } from "./build-rows";
import { buildView } from "./build-view";

const card = (name: string, facts: Partial<NewDeckCard> = {}): BuildCard =>
  buildCardOf(newDeckCard(name, { typeLine: "Artifact", ...facts }));
const legend = (name: string, oracleText: string): BuildCard =>
  card(name, { typeLine: "Legendary Creature — Human", oracleText });

const ATRAXA = legend("Atraxa, Praetors' Voice", "Flying");
const THRASIOS = legend("Thrasios, Triton Hero", "Partner");
const TYMNA = legend("Tymna the Weaver", "Partner");
const LURRUS = legend("Lurrus of the Dream-Den", "Companion — …");
const FOREST = card("Forest", { quantity: 6, typeLine: "Basic Land — Forest" });
const STUDY = card("Rhystic Study");

const aBuild = (
  main: readonly BuildCard[] = [
    inSlot(ATRAXA, "commander"),
    FOREST,
    STUDY,
    THRASIOS,
    TYMNA,
  ]
): EditableBuild => ({ format: "commander", main, changes: [] });

function after(build: EditableBuild, edit: BuildEdit): EditableBuild {
  const result = editBuild(build, [edit]);
  if (result.kind === "refused") throw new Error(result.reason);
  return { ...build, changes: result.changes };
}
const cardsOf = (build: EditableBuild) =>
  buildView(build).lines.map(
    ({ card: { quantity, name, zone } }) => `${quantity} ${name} (${zone})`
  );
const slotsOf = (build: EditableBuild) =>
  Object.fromEntries(
    buildView(build).slots.map(({ slot, name }) => [slot, name])
  );

describe("moving a line to another zone", () => {
  it("takes every copy along in its printing, and one undo brings them back", () => {
    const build = aBuild([FOREST, STUDY]);
    const edit = movedLine(buildView(build), FOREST, "sideboard");

    const moved = after(build, edit);

    expect(cardsOf(moved)).toEqual([
      "1 Rhystic Study (main)",
      "6 Forest (sideboard)",
    ]);
    expect(buildView(moved).lines[1]?.card.scryfallId).toBe(FOREST.scryfallId);
    const back = editTakingBack(build, edit);
    expect(back && after(moved, back).changes).toEqual([]);
  });

  it("joins the copies already there, and leaves behind what a line cannot hold", () => {
    const aside = { ...FOREST, zone: "sideboard" as const, quantity: 95 };
    const build = aBuild([FOREST, aside]);

    const moved = after(
      build,
      movedLine(buildView(build), FOREST, "sideboard")
    );

    expect(cardsOf(moved)).toEqual([
      "2 Forest (main)",
      "99 Forest (sideboard)",
    ]);
  });
});

describe("the slots a card may take", () => {
  it.each([
    ["a legendary creature", ATRAXA, ["commander"]],
    ["a card that pairs with the commander", TYMNA, ["commander", "partner"]],
    ["a card with Companion", LURRUS, ["commander", "companion"]],
    ["any other card", STUDY, []],
  ])("%s", (_what, held, slots) => {
    const build = aBuild([inSlot(THRASIOS, "commander"), FOREST]);

    expect(slotsOpenTo("commander", buildView(build), held)).toEqual(slots);
  });

  it("are none in a format without a commander, but the companion's (CR 903.3)", () => {
    const view = buildView(aBuild([FOREST]));

    expect(slotsOpenTo("modern", view, THRASIOS)).toEqual([]);
    expect(slotsOpenTo("modern", view, LURRUS)).toEqual(["companion"]);
  });
});

describe("the command zone by hand", () => {
  it("seats a card out of its line, in place of the commander", () => {
    const build = aBuild();

    const led = after(build, seated(buildView(build), THRASIOS, "commander"));

    expect(slotsOf(led)).toEqual({ commander: THRASIOS.name });
    expect(cardsOf(led)).not.toContain("1 Thrasios, Triton Hero (main)");
  });

  it("keeps a partner that pairs with the new commander, and lets go one that does not", () => {
    const build = aBuild([
      inSlot(ATRAXA, "commander"),
      FOREST,
      THRASIOS,
      TYMNA,
      legend("Kraum, Ludevic's Opus", "Partner"),
    ]);
    const led = after(build, seated(buildView(build), THRASIOS, "commander"));
    const pair = after(led, seated(buildView(led), TYMNA, "partner"));
    expect(slotsOf(pair)).toEqual({
      commander: THRASIOS.name,
      partner: TYMNA.name,
    });

    const kraum = buildView(pair).lines.find(({ card: { name } }) =>
      name.startsWith("Kraum")
    );
    if (!kraum) throw new Error("No Kraum");
    expect(
      slotsOf(after(pair, seated(buildView(pair), kraum.card, "commander")))
    ).toEqual({ commander: kraum.card.name, partner: TYMNA.name });

    const back = after(pair, followedSlot(pair, buildView(pair), "commander"));
    expect(slotsOf(back)).toEqual({ commander: ATRAXA.name });
    const solo = { ...ATRAXA, name: "Krenko, Mob Boss" };
    const withSolo = { ...pair, main: [...pair.main, solo] };
    expect(
      slotsOf(after(withSolo, seated(buildView(withSolo), solo, "commander")))
    ).toEqual({ commander: solo.name });
  });

  it("empties the partner's slot with the commander's, and the partner's alone", () => {
    const main = [
      inSlot(THRASIOS, "commander"),
      inSlot(TYMNA, "partner"),
      FOREST,
    ];
    const build = aBuild(main);
    const view = buildView(build);

    expect(slotsOf(after(build, emptiedSlot(view, "commander")))).toEqual({
      commander: null,
      partner: null,
    });
    const alone = after(build, emptiedSlot(view, "partner"));
    expect(slotsOf(alone)).toEqual({ commander: THRASIOS.name, partner: null });
    expect(
      after(alone, followedSlot(alone, buildView(alone), "partner")).changes
    ).toEqual([]);
  });
});
