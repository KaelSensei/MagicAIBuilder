import { describe, expect, it } from "vitest";
import { GAME_CHANGERS_LIST_SOURCE } from "@/lib/constants/brackets";
import { LUTRI_SPELLCHASER_NAME } from "@/lib/deck/companion";
import {
  COMMANDER_ANNOUNCEMENTS,
  commanderRulesOn,
  currentCommanderRules,
} from "./commander-rules-versions";

// Expected lists: Wizards' announcements, read on 2026-12-14 (URLs in the module), and the official
// banned list of https://magic.wizards.com/en/banned-restricted-list read the same day.

function rulesOn(date: string) {
  const rules = commanderRulesOn(date);
  if (rules === null) throw new Error(`no Commander rules on ${date}`);
  return rules;
}

describe("the Commander rules in force on a date (I-48 slice 1)", () => {
  it("knows no version before the brackets were published", () => {
    expect(commanderRulesOn("2025-02-10")).toBeNull();
  });

  it.each([
    ["2025-02-11", 40, 49],
    ["2025-04-22", 61, 42 + 2],
    ["2025-10-21", 51, 42 + 2],
    ["2026-02-09", 53, 42],
    ["2026-12-14", 59, 40],
  ])(
    "holds the published number of Game Changers and banned cards on %s",
    (date, gameChangers, banned) => {
      expect(rulesOn(date).gameChangers).toHaveLength(gameChangers);
      expect(rulesOn(date).banned).toHaveLength(banned);
    }
  );

  it("keeps a version in force until the day before the next one", () => {
    expect(rulesOn("2025-04-21").announcedOn).toBe("2025-02-11");
    expect(rulesOn("2025-04-22").announcedOn).toBe("2025-04-22");
    expect(rulesOn("2030-01-01")).toEqual(currentCommanderRules());
  });

  it("lists Food Chain as a Game Changer from April to October 2025 only", () => {
    expect(rulesOn("2025-04-21").gameChangers).not.toContain("Food Chain");
    expect(rulesOn("2025-10-20").gameChangers).toContain("Food Chain");
    expect(rulesOn("2025-10-21").gameChangers).not.toContain("Food Chain");
  });

  it("moves Biorhythm from the banned list to the Game Changers on 9 February 2026", () => {
    expect(rulesOn("2026-02-08").banned).toContain("Biorhythm");
    expect(rulesOn("2026-02-09").banned).not.toContain("Biorhythm");
    expect(rulesOn("2026-02-09").gameChangers).toContain("Biorhythm");
  });

  it("follows Sway of the Stars: banned, then a Game Changer, then neither", () => {
    const card = "Sway of the Stars";

    expect(rulesOn("2025-04-21").banned).toContain(card);
    expect(rulesOn("2025-04-22").banned).not.toContain(card);
    expect(rulesOn("2025-04-22").gameChangers).toContain(card);
    expect(rulesOn("2025-10-21").gameChangers).not.toContain(card);
    expect(rulesOn("2025-10-21").banned).not.toContain(card);
  });

  it("moves Griselbrand and Sylvan Primordial from the banned list to the Game Changers on 14 December 2026", () => {
    const moved = ["Griselbrand", "Sylvan Primordial"];

    expect(rulesOn("2026-12-13").banned).toEqual(expect.arrayContaining(moved));
    expect(rulesOn("2026-12-14").gameChangers).toEqual(
      expect.arrayContaining(moved)
    );
  });

  it("drops Biorhythm from the Game Changers on 14 December 2026, and does not ban it again", () => {
    expect(rulesOn("2026-12-13").gameChangers).toContain("Biorhythm");
    expect(rulesOn("2026-12-14").gameChangers).not.toContain("Biorhythm");
    expect(rulesOn("2026-12-14").banned).not.toContain("Biorhythm");
  });

  it("turns Lutri's ban into a ban as a companion only", () => {
    const before = rulesOn("2026-02-08");
    const after = rulesOn("2026-02-09");

    expect(before.banned).toContain("Lutri, the Spellchaser");
    expect(before.bannedAsCompanion).toEqual([]);
    expect(after.banned).not.toContain("Lutri, the Spellchaser");
    expect(after.bannedAsCompanion).toEqual(["Lutri, the Spellchaser"]);
    expect(after.gameChangers).not.toContain("Lutri, the Spellchaser");
  });
});

describe("the announcements behind the versions", () => {
  it("only removes a card its list held, and only adds one it did not", () => {
    for (const [index, announcement] of COMMANDER_ANNOUNCEMENTS.entries()) {
      const before = COMMANDER_ANNOUNCEMENTS[index - 1];
      if (before === undefined) continue;
      const rules = rulesOn(before.date);
      for (const { list, added, removed } of announcement.changes) {
        expect(rules[list]).toEqual(expect.arrayContaining([...removed]));
        expect(rules[list].filter((name) => added.includes(name))).toEqual([]);
      }
    }
  });

  it("never holds a card as banned and a Game Changer at once", () => {
    for (const { date } of COMMANDER_ANNOUNCEMENTS) {
      const { banned, gameChangers } = rulesOn(date);

      expect(banned.filter((name) => gameChangers.includes(name))).toEqual([]);
    }
  });

  it("runs from the oldest to the newest, each with an official source", () => {
    const dates = COMMANDER_ANNOUNCEMENTS.map(({ date }) => date);

    expect(dates).toEqual([...dates].sort());
    for (const { url } of COMMANDER_ANNOUNCEMENTS) {
      expect(url).toMatch(/^https:\/\/magic\.wizards\.com\//);
    }
  });
});

// The builder's bundle has no room for the history, so it keeps its own constants.
describe("the constants the builder still holds", () => {
  it("dates the Game Changers list by its last change", () => {
    const last = COMMANDER_ANNOUNCEMENTS.filter(({ changes }) =>
      changes.some(({ list }) => list === "gameChangers")
    ).at(-1);

    expect(GAME_CHANGERS_LIST_SOURCE).toEqual({
      date: last?.date,
      url: last?.url,
    });
  });

  it("names the one card banned as a companion", () => {
    expect(currentCommanderRules().bannedAsCompanion).toEqual([
      LUTRI_SPELLCHASER_NAME,
    ]);
  });
});
