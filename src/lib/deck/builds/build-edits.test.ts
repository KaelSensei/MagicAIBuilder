// @vitest-environment node
/**
 * Editing a build's cards (I-55 3.3, 3.4): what each edit leaves in the build, what the editor then
 * shows, and the edits refused. Solitary: the rules are pure.
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import type { BuildEdit, EditableBuild, SingleBuildEdit } from "./build-edit";
import { editTakingBack } from "./build-edit-undo";
import { editBuild } from "./build-edits";
import { MAX_CHANGES_PER_BUILD } from "./build-limits";
import { inSlot } from "./build-moves";
import { buildCardOf, changesBetween, type BuildCard } from "./build-rows";
import { buildView, changesThatStand, type BuildCards } from "./build-view";

const card = (name: string, facts: Partial<NewDeckCard> = {}): BuildCard =>
  buildCardOf(newDeckCard(name, { typeLine: "Artifact", ...facts }));

const ATRAXA = card("Atraxa, Praetors' Voice", {
  isCommander: true,
  category: "commander",
});
const FOREST = card("Forest", { quantity: 6, typeLine: "Basic Land — Forest" });
const STUDY = card("Rhystic Study");
const REMORA = card("Mystic Remora");
const MAIN = [ATRAXA, FOREST, STUDY];

/** The build that wants these cards, made against the main build given. */
const aBuild = (
  wanted: readonly BuildCard[] = MAIN,
  main: readonly BuildCard[] = MAIN
): EditableBuild => ({
  format: "commander",
  main,
  changes: changesBetween(main, wanted),
});

const setLine = (
  name: string,
  quantity: number,
  added: BuildCard | null = null
): SingleBuildEdit => ({
  kind: "setLine",
  name,
  zone: "main",
  quantity,
  card: added,
});
const followMain = (name: string): SingleBuildEdit => ({
  kind: "followMainLine",
  name,
  zone: "main",
});

function edited(build: EditableBuild, ...edits: readonly BuildEdit[]) {
  const result = editBuild(build, edits);
  if (result.kind === "refused") throw new Error(result.reason);
  return { ...build, changes: result.changes };
}

/** What the editor shows, as `"6 Forest (quantity)"`; a card left out as `"out: 6 Forest"`. */
function shown(build: BuildCards): readonly string[] {
  const { lines, out } = buildView(build);
  return [
    ...lines.map(
      ({ card: { quantity, name }, marker }) =>
        `${quantity} ${name}${marker ? ` (${marker.kind})` : ""}`
    ),
    ...out.map(({ card: { quantity, name } }) => `out: ${quantity} ${name}`),
  ];
}

describe("editing a build's cards", () => {
  it("marks the cards added, taken out and in another number", () => {
    const build = edited(
      aBuild(),
      setLine("Mystic Remora", 1, REMORA),
      setLine("Rhystic Study", 0),
      setLine("Forest", 4)
    );

    expect(shown(build)).toEqual([
      "4 Forest (quantity)",
      "1 Mystic Remora (add)",
      "out: 1 Rhystic Study",
    ]);
    expect(buildView(build).differences).toBe(3);
  });

  it("keeps no change for a line brought back to the main build's", () => {
    const build = edited(
      aBuild(),
      setLine("Forest", 4),
      setLine("Rhystic Study", 0),
      setLine("Forest", 6),
      setLine("Rhystic Study", 1)
    );

    expect(build.changes).toEqual([]);
  });

  it("changes nothing more when the same edit is sent twice", () => {
    const edits = [setLine("Mystic Remora", 1, REMORA), setLine("Forest", 5)];

    const once = edited(aBuild(), ...edits);

    expect(edited(once, ...edits)).toEqual(once);
  });

  it("matches a card however its name is written", () => {
    expect(shown(edited(aBuild(), setLine("rhystic study", 0)))).toEqual([
      "6 Forest",
      "out: 1 Rhystic Study",
    ]);
  });

  it("holds a card the main build lacks with all it needs to be shown", () => {
    const { changes } = edited(aBuild(), setLine("Mystic Remora", 1, REMORA));

    expect(changes).toEqual([
      {
        change: {
          target: "line",
          zone: "main",
          name: "Mystic Remora",
          position: 0,
          expected: null,
          value: { quantity: 1, printing: REMORA.scryfallId },
        },
        card: REMORA,
      },
    ]);
  });

  it("shows another printing, and keeps it when the copies change", () => {
    const other = { ...FOREST, scryfallId: "other", imageUri: "other.webp" };
    const build = edited(
      aBuild(),
      setLine("Forest", 6, other),
      setLine("Forest", 5)
    );

    expect(buildView(build).lines[0]).toMatchObject({
      card: { quantity: 5, scryfallId: "other", imageUri: "other.webp" },
      marker: { kind: "quantity", mainQuantity: 6, isOtherPrinting: true },
    });
    expect(
      buildView(edited(aBuild(), setLine("Forest", 6, other))).lines[0]?.marker
    ).toEqual({ kind: "printing" });
  });

  it("numbers the changes by their place, as the store reads them back", () => {
    const { changes } = edited(
      aBuild(),
      setLine("Mystic Remora", 1, REMORA),
      setLine("Forest", 4),
      setLine("Mystic Remora", 0)
    );

    expect(changes.map(({ change }) => change)).toMatchObject([
      { name: "Forest", position: 0 },
    ]);
  });

  it("follows the main build's commander again", () => {
    const tymna = card("Tymna the Weaver", {
      isCommander: true,
      category: "commander",
    });
    const build = aBuild([tymna, FOREST, STUDY]);
    expect(buildView(build).slots).toEqual([
      {
        slot: "commander",
        name: "Tymna the Weaver",
        card: tymna,
        isChanged: true,
        mainName: ATRAXA.name,
      },
    ]);

    const followed = edited(build, {
      kind: "followMainSlot",
      slot: "commander",
    });

    expect(buildView(followed).slots).toMatchObject([
      { name: ATRAXA.name, card: ATRAXA, isChanged: false },
    ]);
  });
});

describe("a build whose main build moved", () => {
  /** The build has 4 Forests in place of 6 and no Rhystic Study. */
  const build = aBuild([ATRAXA, { ...FOREST, quantity: 4 }]);
  const moved: EditableBuild = {
    ...build,
    main: [ATRAXA, { ...FOREST, quantity: 8 }, STUDY],
  };

  it("shows the main build's line, says so, and says what the build wanted", () => {
    expect(shown(moved)).toEqual(["8 Forest (held)", "out: 1 Rhystic Study"]);
    expect(buildView(moved).held).toEqual([
      {
        target: "line",
        name: "Forest",
        zone: "main",
        mainQuantity: 8,
        wantedQuantity: 4,
        isOtherPrinting: false,
        lostPrinting: null,
      },
    ]);
    expect(buildView(moved).differences).toBe(1);
  });

  it("keeps that change when another line is edited", () => {
    const after = edited(moved, setLine("Mystic Remora", 1, REMORA));

    expect(buildView(after).held).toHaveLength(1);
  });

  it("refuses to write over it, and drops it when asked", () => {
    expect(editBuild(moved, [setLine("Forest", 5)])).toEqual({
      kind: "refused",
      reason: "held",
      subject: "Forest",
    });

    const followed = edited(moved, followMain("Forest"));

    expect(shown(followed)).toEqual(["8 Forest", "out: 1 Rhystic Study"]);
  });

  it("names a held change whose card the main build no longer has", () => {
    const gone = { ...build, main: [ATRAXA, STUDY] };

    expect(shown(gone)).toEqual(["out: 1 Rhystic Study"]);
    expect(buildView(gone).held).toMatchObject([
      {
        name: "Forest",
        mainQuantity: 0,
        wantedQuantity: 4,
        lostPrinting: FOREST.scryfallId,
      },
    ]);
  });

  it("says when what sets the two apart is the printing", () => {
    const chosen = aBuild([ATRAXA, { ...FOREST, scryfallId: "mine" }, STUDY]);
    const main = [ATRAXA, { ...FOREST, scryfallId: "theirs" }, STUDY];

    expect(buildView({ ...chosen, main }).held).toMatchObject([
      { mainQuantity: 6, wantedQuantity: 6, isOtherPrinting: true },
    ]);
  });

  it("names the changes the main build has made too", () => {
    const tymna = { ...ATRAXA, name: "Tymna the Weaver" };
    const caughtUp = aBuild([tymna, { ...FOREST, quantity: 4 }]);

    expect(
      buildView({ ...caughtUp, main: [tymna, { ...FOREST, quantity: 4 }] })
    ).toMatchObject({
      absorbed: [
        { slot: "commander", name: "Tymna the Weaver" },
        { name: "Forest", zone: "main", quantity: 4 },
        { name: "Rhystic Study", quantity: 0 },
      ],
      held: [],
      differences: 0,
    });
  });

  it("names a commander the main build changed as well", () => {
    const tymna = { ...ATRAXA, name: "Tymna the Weaver" };
    const thrasios = { ...ATRAXA, name: "Thrasios, Triton Hero" };
    const other = { ...aBuild([tymna, FOREST, STUDY]), main: [thrasios] };

    expect(buildView(other).held[0]).toEqual({
      target: "commandSlot",
      slot: "commander",
      mainName: "Thrasios, Triton Hero",
      wantedName: "Tymna the Weaver",
    });
  });

  it("drops a change the main build caught up with, on the next edit", () => {
    const caughtUp = { ...build, main: [ATRAXA, FOREST] };
    expect(changesThatStand(caughtUp)).toHaveLength(1);

    const { changes } = edited(caughtUp, setLine("Mystic Remora", 1, REMORA));

    expect(changes.map(({ change }) => change)).toMatchObject([
      { name: "Forest" },
      { name: "Mystic Remora" },
    ]);
  });
});

describe("an edit refused", () => {
  it.each<[string, BuildEdit]>([
    ["a second copy (CR 903.5b)", setLine("Rhystic Study", 2)],
    [
      "a copy in the sideboard of a card in the deck",
      {
        kind: "setLine",
        name: "Rhystic Study",
        zone: "sideboard",
        quantity: 1,
        card: { ...STUDY, zone: "sideboard" },
      },
    ],
    ["the commander among the cards", setLine(ATRAXA.name, 1, ATRAXA)],
  ])("%s", (_case, edit) => {
    expect(editBuild(aBuild(), [edit])).toMatchObject({
      kind: "refused",
      reason: "copy-limit",
    });
  });

  it("bringing back a card the build holds elsewhere", () => {
    const build = edited(aBuild(), setLine("Rhystic Study", 0), {
      kind: "setLine",
      name: "Rhystic Study",
      zone: "sideboard",
      quantity: 1,
      card: { ...STUDY, zone: "sideboard" },
    });

    expect(editBuild(build, [followMain("Rhystic Study")])).toMatchObject({
      reason: "copy-limit",
    });
  });

  it("not a basic land, a card kept for later, nor a list already past the limit", () => {
    const tooMany = [ATRAXA, { ...STUDY, quantity: 3 }];
    const considered: BuildEdit = {
      kind: "setLine",
      name: "Rhystic Study",
      zone: "maybeboard",
      quantity: 1,
      card: { ...STUDY, zone: "maybeboard" },
    };

    expect(editBuild(aBuild(), [setLine("Forest", 20)]).kind).toBe("edited");
    expect(editBuild(aBuild(), [considered]).kind).toBe("edited");
    expect(
      editBuild(aBuild(tooMany, tooMany), [setLine("Rhystic Study", 2)]).kind
    ).toBe("edited");
  });

  it("a card neither build has", () => {
    expect(editBuild(aBuild(), [setLine("Mystic Remora", 1)])).toEqual({
      kind: "refused",
      reason: "no-such-card",
      subject: "Mystic Remora",
    });
  });

  it("one change more than a build may have, with every edit beside it", () => {
    const cards = Array.from({ length: MAX_CHANGES_PER_BUILD }, (_, index) =>
      card(`Card ${index}`)
    );
    const full = aBuild([...MAIN, ...cards]);
    const remora = setLine("Mystic Remora", 1, REMORA);

    expect(editBuild(full, [setLine("Card 0", 0), remora]).kind).toBe("edited");
    expect(editBuild(full, [remora])).toMatchObject({
      reason: "too-many-changes",
    });
  });
});

describe("taking an edit back", () => {
  const other = { ...FOREST, scryfallId: "other" };
  const start = edited(
    aBuild(),
    setLine("Mystic Remora", 1, REMORA),
    setLine("Rhystic Study", 0),
    setLine("Forest", 4, other)
  );

  it.each<[string, BuildEdit]>([
    ["an added card taken out", setLine("Mystic Remora", 0)],
    ["a card put back", setLine("Rhystic Study", 1)],
    ["a card that follows the main build again", followMain("Forest")],
    ["a card in another number", setLine("Forest", 9)],
    ["a card added", setLine("Sol Ring", 1, card("Sol Ring"))],
  ])("%s", (_case, edit) => {
    const back = editTakingBack(start, edit);
    if (!back) throw new Error("Cannot be taken back");

    expect(shown(edited(start, edit, back)).toSorted()).toEqual(
      shown(start).toSorted()
    );
    expect(
      buildView(edited(start, edit, back)).lines.find(
        ({ card: { name } }) => name === "Forest"
      )?.card.scryfallId
    ).toBe("other");
  });

  it("is not offered where no edit could do it", () => {
    const moved = { ...start, main: [ATRAXA, { ...FOREST, quantity: 8 }] };

    expect(editTakingBack(moved, followMain("Forest"))).toBeNull();
    expect(
      editTakingBack(moved, {
        kind: "together",
        edits: [setLine("Mystic Remora", 0), followMain("Forest")],
      })
    ).toBeNull();
  });
});

const THRASIOS = card("Thrasios, Triton Hero", {
  typeLine: "Legendary Creature — Merfolk Wizard",
  oracleText: "Partner (You can have two commanders if both have partner.)",
  isCommander: true,
  category: "commander",
});
const TYMNA = card("Tymna the Weaver", {
  typeLine: "Legendary Creature — Human Cleric",
  oracleText: "Partner (You can have two commanders if both have partner.)",
  isCommander: true,
  isPartner: true,
  category: "commander",
});
const LURRUS = card("Lurrus of the Dream-Den", {
  typeLine: "Legendary Creature — Cat Nightmare",
  oracleText: "Companion — Each permanent card in your starting deck…",
  category: "companion",
});
const seat = (
  slot: "commander" | "partner" | "companion",
  held: BuildCard | null
): SingleBuildEdit => ({ kind: "setSlot", slot, card: held });
const slotNames = (build: BuildCards) =>
  buildView(build).slots.map(({ slot, name }) => `${slot}: ${name}`);

describe("the command zone of a build", () => {
  it("holds another commander, and says what the main build has", () => {
    const build = edited(aBuild(), seat("commander", THRASIOS));

    expect(buildView(build).slots).toEqual([
      {
        slot: "commander",
        name: THRASIOS.name,
        card: THRASIOS,
        isChanged: true,
        mainName: ATRAXA.name,
      },
    ]);
    expect(build.changes).toHaveLength(1);
  });

  it("keeps no change once it holds the main build's commander again", () => {
    const build = edited(
      aBuild(),
      seat("commander", THRASIOS),
      seat("commander", ATRAXA)
    );

    expect(build.changes).toEqual([]);
  });

  it("may be left empty", () => {
    expect(slotNames(edited(aBuild(), seat("commander", null)))).toEqual([
      "commander: null",
    ]);
  });

  it("takes a partner that pairs with the build's own commander (CR 702.124)", () => {
    expect(editBuild(aBuild(), [seat("partner", TYMNA)])).toEqual({
      kind: "refused",
      reason: "no-pair",
      subject: TYMNA.name,
    });

    const build = edited(
      aBuild(),
      seat("commander", THRASIOS),
      seat("partner", TYMNA)
    );

    expect(slotNames(build)).toEqual([
      "commander: Thrasios, Triton Hero",
      "partner: Tymna the Weaver",
    ]);
  });

  it("refuses to follow a main commander that the build's partner cannot join", () => {
    const build = edited(
      aBuild(),
      seat("commander", THRASIOS),
      seat("partner", TYMNA)
    );

    expect(
      editBuild(build, [{ kind: "followMainSlot", slot: "commander" }])
    ).toMatchObject({ reason: "no-pair" });
  });

  it("leaves a pair the main build already has as it is, whatever it is", () => {
    const main = [ATRAXA, TYMNA, FOREST];

    expect(editBuild(aBuild(main, main), [setLine("Forest", 4)]).kind).toBe(
      "edited"
    );
  });

  it("takes a companion, not another card nor one its format refuses (CR 702.139a)", () => {
    expect(slotNames(edited(aBuild(), seat("companion", LURRUS)))).toContain(
      "companion: Lurrus of the Dream-Den"
    );
    expect(
      editBuild(aBuild(), [
        seat("companion", { ...STUDY, category: "companion" }),
      ])
    ).toMatchObject({ reason: "no-companion", subject: "Rhystic Study" });
    expect(
      editBuild({ ...aBuild(), format: "oathbreaker" }, [
        seat("companion", LURRUS),
      ])
    ).toMatchObject({ reason: "no-companion" });
  });

  it("refuses a companion in a deck without a commander (CR 702.139b)", () => {
    const main = [FOREST];

    expect(
      editBuild(aBuild(main, main), [seat("companion", LURRUS)])
    ).toMatchObject({ reason: "no-companion" });
  });

  it("refuses to write over a slot the main build changed since", () => {
    const build = edited(aBuild(), seat("commander", THRASIOS));
    const moved = { ...build, main: [TYMNA_ALONE, FOREST, STUDY] };

    expect(editBuild(moved, [seat("commander", ATRAXA)])).toEqual({
      kind: "refused",
      reason: "held",
      subject: "commander",
    });
  });

  it("counts a commander among the copies of its card (CR 903.5b)", () => {
    expect(
      editBuild(aBuild(), [
        seat("commander", inSlot({ ...STUDY, quantity: 1 }, "commander")),
      ])
    ).toMatchObject({ reason: "copy-limit", subject: "Rhystic Study" });
  });
});

const TYMNA_ALONE = card(TYMNA.name, {
  isCommander: true,
  category: "commander",
});

describe("several edits made together", () => {
  const swap: BuildEdit = {
    kind: "together",
    edits: [
      {
        kind: "setLine",
        name: "Rhystic Study",
        zone: "sideboard",
        quantity: 1,
        card: { ...STUDY, zone: "sideboard" },
      },
      {
        kind: "setLine",
        name: "Rhystic Study",
        zone: "main",
        quantity: 0,
        card: null,
      },
      {
        kind: "setLine",
        name: "Forest",
        zone: "main",
        quantity: 4,
        card: null,
      },
      { kind: "setSlot", slot: "commander", card: THRASIOS },
    ],
  };

  it("are judged by what they leave, not on the way there", () => {
    expect(shown(edited(aBuild(), swap))).toEqual([
      "4 Forest (quantity)",
      "1 Rhystic Study (add)",
      "out: 1 Rhystic Study",
    ]);
  });

  it("change nothing when one of them cannot be made, and name it", () => {
    expect(
      editBuild(aBuild(), [
        {
          kind: "together",
          edits: [
            {
              kind: "setLine",
              name: "Forest",
              zone: "main",
              quantity: 4,
              card: null,
            },
            {
              kind: "setLine",
              name: "Rhystic Study",
              zone: "main",
              quantity: 2,
              card: null,
            },
          ],
        },
      ])
    ).toEqual({
      kind: "refused",
      reason: "copy-limit",
      subject: "Rhystic Study",
    });
  });

  it("are taken back by one edit", () => {
    const start = edited(aBuild(), setLine("Forest", 5));
    const back = editTakingBack(start, swap);
    if (!back) throw new Error("Cannot be taken back");

    const after = edited(start, swap, back);

    expect(shown(after).toSorted()).toEqual(shown(start).toSorted());
    expect(slotNames(after)).toEqual(slotNames(start));
  });

  it("are taken back to another commander, and to an empty slot", () => {
    const alone = edited(aBuild(), seat("commander", THRASIOS));
    const empty = edited(aBuild(), seat("commander", null));
    for (const start of [alone, empty]) {
      const edit: BuildEdit = { kind: "followMainSlot", slot: "commander" };
      const back = editTakingBack(start, edit);
      if (!back) throw new Error("Cannot be taken back");
      expect(edited(start, edit, back)).toEqual(start);
    }
  });
});
