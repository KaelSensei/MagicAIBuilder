import { describe, expect, it } from "vitest";
import { BRACKET_LEVELS } from "@/lib/constants/brackets";
import { createDeckPlan } from "./deck-plan";

/** The rules the copilot must apply, per official bracket (bracket text of 2026-12-14). */
const OFFICIAL_RULES = [
  {
    bracket: 1,
    lines: [
      "Bracket 1 (Exhibition): theme and flavour over power",
      "No Game Changers",
      "No two-card combos (game-ending, lockout or infinite)",
      "No mass land denial or intent to take multiple extra turns",
      "Tutors are allowed unless they are Game Changers",
      "Expect to play about 9 turns before you lose",
    ],
  },
  {
    bracket: 2,
    lines: [
      "Bracket 2 (Battlecruiser): longer, incremental games with low early pressure",
      "No Game Changers",
      "No two-card combos (game-ending, lockout or infinite)",
      "No mass land denial or intent to take multiple extra turns",
      "Tutors are allowed unless they are Game Changers",
      "Expect to play about 8 turns before you lose",
    ],
  },
  {
    bracket: 3,
    lines: [
      "Bracket 3 (Clash): more disruption, consistency and power",
      "Up to 3 Game Changers, none of them Permanent Fast Mana (Ancient Tomb, Chrome Mox, Gaea's Cradle, Gemstone Caverns, Grim Monolith, Lion's Eye Diamond, Mana Vault, Mishra's Workshop, Mox Amber, Mox Diamond, Mox Opal, Serra's Sanctum)",
      "No two-card combos (game-ending, lockout or infinite)",
      "No mass land denial or intent to take multiple extra turns",
      "Expect to play about 7 turns before you lose",
    ],
  },
  {
    bracket: 4,
    lines: [
      "Bracket 4 (High-Power): explosive, well-tuned decks",
      "Up to 6 Game Changers, at most 3 of them Permanent Fast Mana (Ancient Tomb, Chrome Mox, Gaea's Cradle, Gemstone Caverns, Grim Monolith, Lion's Eye Diamond, Mana Vault, Mishra's Workshop, Mox Amber, Mox Diamond, Mox Opal, Serra's Sanctum)",
      "No mass land denial",
      "Expect to play about 5 turns before you lose",
    ],
  },
  {
    bracket: 5,
    lines: [
      "Bracket 5 (Unlimited): no restrictions, you are trying to win; includes cEDH",
      "Unlimited Game Changers",
    ],
  },
] as const;

describe("createDeckPlan bracket rules", () => {
  it.each(OFFICIAL_RULES)(
    "gives the copilot the official rules of Bracket $bracket",
    ({ bracket, lines }) => {
      const plan = createDeckPlan({
        budget: null,
        colors: ["B"],
        strategy: "Midrange",
        commanderName: null,
        bracket,
      });

      expect(plan.constraints.slice(-lines.length)).toEqual(lines);
    }
  );

  // Wizards removed the tutor restriction on 2025-10-21.
  it.each(BRACKET_LEVELS)("restricts no tutors at Bracket %i", (bracket) => {
    const plan = createDeckPlan({
      budget: null,
      colors: ["U"],
      strategy: "Combo",
      commanderName: null,
      bracket,
    });

    for (const line of plan.constraints.filter((constraint) =>
      /tutor/i.test(constraint)
    )) {
      expect(line).toBe("Tutors are allowed unless they are Game Changers");
    }
  });
});

describe("createDeckPlan", () => {
  it("turns a control brief into a concrete plan", () => {
    const plan = createDeckPlan({
      budget: 200,
      colors: ["W", "U"],
      strategy: "Control",
      commanderName: "Shorikai, Genesis Engine",
      bracket: 3,
    });

    expect(plan.gameplan).toContain("control");
    expect(plan.winConditions).toHaveLength(2);
    expect(plan.roles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ role: "Lands", target: "36-38" }),
        expect.objectContaining({ role: "Interaction", target: "12-15" }),
      ])
    );
    expect(plan.constraints).toEqual(
      expect.arrayContaining([
        "White, Blue color identity only",
        "Use Shorikai, Genesis Engine as commander",
        "$200 maximum per card",
        "Bracket 3 (Clash): more disruption, consistency and power",
      ])
    );
  });

  it("adapts win conditions and roles to a tokens strategy", () => {
    const plan = createDeckPlan({
      budget: null,
      colors: ["G", "W"],
      strategy: "Tokens",
      commanderName: null,
      bracket: 2,
    });

    expect(plan.winConditions[0]).toContain("token");
    expect(plan.roles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ role: "Token makers" }),
        expect.objectContaining({ role: "Payoffs" }),
      ])
    );
    expect(plan.constraints).toContain(
      "Choose a commander with exactly Green, White color identity"
    );
    expect(plan.constraints).toContain("Favor accessible cards; no price cap");
  });

  it("falls back to a balanced plan for an unknown strategy", () => {
    const plan = createDeckPlan({
      budget: null,
      colors: ["C"],
      strategy: "Artifacts matter",
      commanderName: null,
      bracket: 1,
    });

    expect(plan.gameplan).toContain("Artifacts matter");
    expect(plan.roles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ role: "Ramp" }),
        expect.objectContaining({ role: "Card advantage" }),
      ])
    );
    expect(plan.constraints).toContain("Colorless color identity only");
  });
});
