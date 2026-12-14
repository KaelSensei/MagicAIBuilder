import { describe, expect, it } from "vitest";
import {
  COMMANDER_ANNOUNCEMENTS,
  currentCommanderRules,
} from "@/modules/format-rules";
import {
  commanderListStanding,
  type CommanderList,
} from "./commander-list-standing";

function standingOf(list: CommanderList) {
  return commanderListStanding(list, {
    rules: currentCommanderRules(),
    announcements: COMMANDER_ANNOUNCEMENTS,
  });
}

// Card statuses: the dated lists of `commander-rules-versions.ts`, whose test holds their sources.

describe("where a list stands under the Commander rules (I-48 slice 4)", () => {
  it("names the banned cards and Game Changers it holds today, in name order", () => {
    const standing = standingOf({
      cards: ["Sol Ring", "Rhystic Study", "Mana Crypt", "Farewell"],
    });

    expect(standing.banned).toEqual(["Mana Crypt"]);
    expect(standing.gameChangers).toEqual(["Farewell", "Rhystic Study"]);
  });

  it("keeps only the announcements that touched a card of the list, the newest first", () => {
    const standing = standingOf({
      cards: ["Sol Ring", "Food Chain", "Farewell"],
    });

    expect(standing.changes).toEqual([
      {
        date: "2026-02-09",
        changes: [{ list: "gameChangers", added: ["Farewell"], removed: [] }],
      },
      {
        date: "2025-10-21",
        changes: [{ list: "gameChangers", added: [], removed: ["Food Chain"] }],
      },
      {
        date: "2025-04-22",
        changes: [{ list: "gameChangers", added: ["Food Chain"], removed: [] }],
      },
    ]);
  });

  it("does not count the first Game Changers list as a change to the deck", () => {
    expect(standingOf({ cards: ["Rhystic Study"] }).changes).toEqual([]);
  });

  it("reads a name whatever its case, and a repeated name once", () => {
    const standing = standingOf({
      cards: ["mana crypt", "MANA CRYPT"],
    });

    expect(standing.banned).toEqual(["Mana Crypt"]);
  });

  it("lets Lutri in the deck, and refuses it as the companion", () => {
    const lutri = "Lutri, the Spellchaser";

    expect(standingOf({ cards: [lutri] })).toMatchObject({
      banned: [],
      bannedAsCompanion: [],
    });
    expect(standingOf({ cards: ["Sol Ring"], companion: lutri })).toMatchObject(
      { banned: [], bannedAsCompanion: [lutri] }
    );
  });

  it("reports nothing for a list no announcement touched", () => {
    expect(standingOf({ cards: ["Sol Ring"] })).toEqual({
      banned: [],
      bannedAsCompanion: [],
      gameChangers: [],
      changes: [],
    });
  });
});
