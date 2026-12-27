// @vitest-environment node
/**
 * Editing a build's cards (I-55 3.3, 3.4): what each edit leaves in the build, what the editor then
 * shows, and the edits refused. Solitary: the rules are pure.
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import {
  editBuild,
  editTakingBack,
  type BuildEdit,
  type EditableBuild,
} from "./build-edits";
import { MAX_CHANGES_PER_BUILD } from "./build-limits";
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
): BuildEdit => ({
  kind: "setLine",
  name,
  zone: "main",
  quantity,
  card: added,
});
const followMain = (name: string): BuildEdit => ({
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
      marker: { kind: "quantity", mainQuantity: 6 },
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
      { name: "Forest", mainQuantity: 0, wantedQuantity: 4 },
    ]);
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
      editTakingBack(start, { kind: "followMainSlot", slot: "commander" })
    ).toBeNull();
  });
});
