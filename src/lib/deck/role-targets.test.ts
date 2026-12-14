// @vitest-environment node
/**
 * How many cards of each job a deck of each bracket wants (I-76 slice 2, requirement 3.4). The
 * figures belong to the guide: the first block reads its tables and fails when the data differs.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BRACKET_LEVELS, type BracketLevel } from "@/lib/constants/brackets";
import {
  AVERAGE_MANA_VALUE,
  ROLE_TARGETS,
  roleGaps,
  type RoleTarget,
} from "./role-targets";
import type { SlotRole } from "./slot-roles";

const GUIDE = readFileSync(
  "docs/product/guides/commander-deckbuilding-by-bracket.md",
  "utf8"
);

/** The guide's row names, for the slots the data holds. */
const SLOT_OF_ROW: ReadonlyMap<string, RoleTarget["slot"]> = new Map([
  ["Lands", "lands"],
  ["Ramp", "ramp"],
  ["Card draw", "cardDraw"],
  ["Interaction", "targetedInteraction"],
  ["Wipes", "massInteraction"],
  ["Protection", "protection"],
  ["Tutors", "tutor"],
]);

/** The "Target composition" table of one bracket, read as targets. */
function guideTargets(bracket: BracketLevel): readonly RoleTarget[] {
  const chapter = GUIDE.split(/^## /m).find((part) =>
    part.startsWith(`Bracket ${bracket}:`)
  );
  const table = chapter?.split("### Target composition")[1]?.split(/^#/m)[0];
  return (table ?? "").split("\n").flatMap((row) => {
    const [, name = "", recommended = "", evidence = ""] = row
      .split("|")
      .map((cell) => cell.trim());
    const slot = SLOT_OF_ROW.get(name);
    if (slot === undefined) return [];
    const [, min, max, open] = /^(\d+)(?:–(\d+))?(\+)?/.exec(recommended) ?? [];
    return [
      {
        slot,
        min: Number(min),
        max: open === undefined ? Number(max ?? min) : null,
        evidence: (["data", "community", "official"] as const).filter((label) =>
          evidence.toLowerCase().includes(`**${label}**`)
        ),
      },
    ];
  });
}

describe("the targets and the guide", () => {
  it.each(BRACKET_LEVELS)("agree at Bracket %i", (bracket) => {
    const targets = guideTargets(bracket);

    expect(targets.length).toBeGreaterThanOrEqual(3);
    expect(ROLE_TARGETS[bracket]).toEqual(targets);
  });
});

/** The guide's average mana value for one bracket, "about 3.2" read as 3.2 to 3.2. */
function guideAverage(bracket: BracketLevel) {
  const chapter = GUIDE.split(/^## /m).find((part) =>
    part.startsWith(`Bracket ${bracket}:`)
  );
  const [, min, max] =
    /^\| Average mana value \|\s*(?:about )?([\d.]+)(?:–([\d.]+))?/m.exec(
      chapter ?? ""
    ) ?? [];
  return { min: Number(min), max: Number(max ?? min) };
}

it.each(BRACKET_LEVELS)(
  "the average mana value agrees with the guide at Bracket %i",
  (bracket) => {
    expect(AVERAGE_MANA_VALUE[bracket]).toEqual(guideAverage(bracket));
  }
);

/** A card with these jobs, in this many copies. */
const played = (roles: readonly SlotRole[], quantity = 1) => ({
  roles,
  quantity,
});

const gapOf = (
  deck: Parameters<typeof roleGaps>[0],
  bracket: BracketLevel,
  slot: RoleTarget["slot"]
) => roleGaps(deck, bracket).find((gap) => gap.slot === slot);

describe("what a deck lacks", () => {
  it("counts copies, and says how many cards are missing to reach the minimum", () => {
    const deck = {
      landCount: 30,
      cards: [played(["ramp"], 3), played(["ramp"])],
    };

    expect(gapOf(deck, 2, "ramp")).toMatchObject({ count: 4, missing: 5 });
    expect(gapOf(deck, 2, "lands")).toMatchObject({ count: 30, missing: 6 });
  });

  it("counts a card in each of its jobs", () => {
    const deck = { landCount: 0, cards: [played(["ramp", "cardDraw"])] };

    expect(gapOf(deck, 2, "ramp")?.count).toBe(1);
    expect(gapOf(deck, 2, "cardDraw")?.count).toBe(1);
  });

  it("lacks nothing at the minimum or above it, the maximum included", () => {
    const deck = { landCount: 36, cards: [played(["ramp"], 40)] };

    expect(gapOf(deck, 2, "lands")?.missing).toBe(0);
    expect(gapOf(deck, 2, "ramp")?.missing).toBe(0);
  });

  it("gives no gap for a job the guide sets no figure for", () => {
    expect(gapOf({ landCount: 0, cards: [] }, 5, "protection")).toBeUndefined();
  });
});
