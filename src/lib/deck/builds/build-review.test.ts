// @vitest-environment node
/**
 * The three choices on a change the main build overtook (I-55 4.4): what each leaves in the build.
 * Solitary: the rules are pure.
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import type { EditableBuild } from "./build-edit";
import { reviewBuild, reviewFirst, type ReviewDecision } from "./build-review";
import { buildCardOf, changesBetween, type BuildCard } from "./build-rows";
import { buildView } from "./build-view";

const card = (name: string, facts: Partial<NewDeckCard> = {}): BuildCard =>
  buildCardOf(newDeckCard(name, { typeLine: "Artifact", ...facts }));
const leader = (name: string, facts: Partial<NewDeckCard> = {}) =>
  card(name, {
    typeLine: "Legendary Creature — Human",
    isCommander: true,
    category: "commander",
    ...facts,
  });

const ATRAXA = leader("Atraxa, Praetors' Voice");
const TYMNA = leader("Tymna the Weaver", { oracleText: "Partner" });
const THRASIOS = leader("Thrasios, Triton Hero", { oracleText: "Partner" });
const FOREST = card("Forest", { quantity: 6, typeLine: "Basic Land — Forest" });
const OTHER_FOREST = { ...FOREST, scryfallId: "other-art" };
const RING = card("Sol Ring");

/** The build that wants these cards, made on one main build and read on another. */
const moved = (
  before: readonly BuildCard[],
  wanted: readonly BuildCard[],
  now: readonly BuildCard[]
): EditableBuild => ({
  format: "commander",
  main: now,
  changes: changesBetween(before, wanted),
});
const forest = { name: "Forest", zone: "main" } as const;

function reviewed(
  build: EditableBuild,
  ...decisions: readonly ReviewDecision[]
) {
  const result = reviewBuild(build, decisions);
  if (result.kind === "refused") throw new Error(result.reason);
  return buildView({ main: build.main, changes: result.changes });
}
const linesOf = ({ lines }: ReturnType<typeof buildView>) =>
  lines.map(({ card: { quantity, name, scryfallId } }) =>
    scryfallId === "other-art"
      ? `${quantity} ${name} (other art)`
      : `${quantity} ${name}`
  );

describe("keeping mine", () => {
  it.each([
    ["the copies", 4, 9, ["4 Forest"]],
    ["the card left out", 0, 9, []],
  ])("keeps %s", (_what, wanted, now, lines) => {
    const build = moved(
      [FOREST],
      [{ ...FOREST, quantity: wanted }],
      [{ ...FOREST, quantity: now }]
    );

    const view = reviewed(build, { kind: "keepMine", place: forest });

    expect(linesOf(view)).toEqual(lines);
    expect(view.held).toEqual([]);
  });

  it("keeps the printing the player chose", () => {
    const build = moved([FOREST], [OTHER_FOREST], [{ ...FOREST, quantity: 9 }]);

    expect(
      linesOf(reviewed(build, { kind: "keepMine", place: forest }))
    ).toEqual(["6 Forest (other art)"]);
  });

  it("follows the main build's printing when the player had only changed the copies", () => {
    const build = moved([FOREST], [{ ...FOREST, quantity: 4 }], [OTHER_FOREST]);

    expect(
      linesOf(reviewed(build, { kind: "keepMine", place: forest }))
    ).toEqual(["4 Forest (other art)"]);
  });

  it("leaves no change when that makes the two the same", () => {
    const build = moved(
      [FOREST],
      [{ ...FOREST, quantity: 4 }],
      [{ ...OTHER_FOREST, quantity: 4 }]
    );

    expect(reviewBuild(build, [{ kind: "keepMine", place: forest }])).toEqual({
      kind: "edited",
      changes: [],
    });
  });

  it("refuses when neither build has the card any more, rather than lose it", () => {
    const build = moved([FOREST], [{ ...FOREST, quantity: 4 }], [RING]);

    expect(reviewBuild(build, [{ kind: "keepMine", place: forest }])).toEqual({
      kind: "refused",
      reason: "no-such-card",
      subject: "Forest",
    });
    expect(
      linesOf(
        reviewed(build, {
          kind: "edit",
          edit: { kind: "setLine", ...forest, quantity: 4, card: FOREST },
        })
      )
    ).toEqual(["1 Sol Ring", "4 Forest"]);
  });

  it("keeps a commander, even beside a partner it cannot lead with", () => {
    // Refused, the player could settle neither slot: no edit is taken until both are (4.4).
    const partner = { ...THRASIOS, isPartner: true };
    const build = moved([TYMNA], [ATRAXA], [leader("Kodama"), partner]);

    const view = reviewed(build, {
      kind: "keepMine",
      place: { slot: "commander" },
    });

    expect(view.slots.map(({ name }) => name)).toEqual([
      ATRAXA.name,
      THRASIOS.name,
    ]);
    expect(view.held).toEqual([]);
  });
});

describe("taking the main build's, or editing", () => {
  const build = moved(
    [FOREST, RING],
    [{ ...FOREST, quantity: 4 }],
    [{ ...FOREST, quantity: 9 }, RING]
  );

  it("drops the change and leaves the others", () => {
    const view = reviewed(build, { kind: "takeMain", place: forest });

    expect(linesOf(view)).toEqual(["9 Forest"]);
    expect(view.out.map(({ card: { name } }) => name)).toEqual(["Sol Ring"]);
  });

  it("gives another number of copies, in the printing of the change", () => {
    const other = moved([FOREST], [OTHER_FOREST], [{ ...FOREST, quantity: 9 }]);
    const edit = {
      kind: "setLine",
      ...forest,
      quantity: 7,
      card: null,
    } as const;

    expect(linesOf(reviewed(other, { kind: "edit", edit }))).toEqual([
      "7 Forest (other art)",
    ]);
  });

  it("holds an edit to the deck's rules (CR 903.5b)", () => {
    const rings = moved([RING], [], [{ ...RING, scryfallId: "other-art" }]);

    expect(
      reviewBuild(rings, [
        {
          kind: "edit",
          edit: {
            kind: "setLine",
            name: "Sol Ring",
            zone: "main",
            quantity: 2,
            card: null,
          },
        },
      ])
    ).toMatchObject({ reason: "copy-limit" });
  });

  it("empties a slot, and does not seat the card of the change again", () => {
    const leaders = moved([TYMNA], [ATRAXA], [THRASIOS]);
    const edit = { kind: "setSlot", slot: "commander", card: null } as const;

    expect(reviewed(leaders, { kind: "edit", edit }).slots).toMatchObject([
      { slot: "commander", name: null, mainName: THRASIOS.name },
    ]);
  });

  it("changes nothing for a card that is not to review", () => {
    expect(
      linesOf(
        reviewed(build, {
          kind: "takeMain",
          place: { name: "Sol Ring", zone: "main" },
        })
      )
    ).toEqual(["9 Forest"]);
  });
});

describe("a build with several changes", () => {
  const swamps = card("Swamp", {
    quantity: 6,
    typeLine: "Basic Land — Swamp",
  });
  const swamp = { name: "Swamp", zone: "main" } as const;
  /** Forest and Swamp wait for a choice; Sol Ring, left out, still stands. */
  const build = moved(
    [FOREST, RING, swamps],
    [
      { ...FOREST, quantity: 4 },
      { ...swamps, quantity: 5 },
    ],
    [{ ...FOREST, quantity: 9 }, RING, { ...swamps, quantity: 8 }]
  );

  it.each([
    ["keepMine", ["4 Forest", "8 Swamp"]],
    ["takeMain", ["9 Forest", "8 Swamp"]],
  ] as const)("settles one with %s and touches no other", (kind, lines) => {
    const result = reviewBuild(build, [{ kind, place: forest }]);

    expect(result.kind).toBe("edited");
    const view = reviewed(build, { kind, place: forest });
    expect(linesOf(view)).toEqual(lines);
    expect(view.held).toMatchObject([{ name: "Swamp", wantedQuantity: 5 }]);
    expect(view.out).toHaveLength(1);
  });

  it("settles them together, and leaves alone a change that already stands", () => {
    const view = reviewed(
      build,
      { kind: "takeMain", place: { name: "Sol Ring", zone: "main" } },
      { kind: "keepMine", place: forest },
      {
        kind: "edit",
        edit: { kind: "setLine", ...swamp, quantity: 7, card: null },
      }
    );

    expect(linesOf(view)).toEqual(["4 Forest", "7 Swamp"]);
    expect(view.held).toEqual([]);
    expect(view.out.map(({ card: { name } }) => name)).toEqual(["Sol Ring"]);
  });
});

describe("what to review first", () => {
  it("names a slot by its place", () => {
    const build = moved([TYMNA], [ATRAXA], [THRASIOS]);

    expect(reviewFirst(build)).toEqual({
      reason: "held",
      subject: "commander",
    });
  });

  it("names the first change set aside, and nothing once all stand", () => {
    const build = moved(
      [FOREST],
      [{ ...FOREST, quantity: 4 }],
      [{ ...FOREST, quantity: 9 }]
    );
    expect(reviewFirst(build)).toEqual({ reason: "held", subject: "Forest" });
    expect(reviewFirst({ ...build, main: [FOREST] })).toBeNull();
    // Absorbed: the main build has it too, so there is nothing to choose.
    expect(
      reviewFirst({ ...build, main: [{ ...FOREST, quantity: 4 }] })
    ).toBeNull();
  });
});
