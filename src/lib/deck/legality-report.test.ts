/**
 * Which surface names which card, once the server has judged the deck (I-42 slice 2): the policy
 * behind the builder's legality panel and its older deck alert.
 */
import { describe, expect, it } from "vitest";
import { aLegalityVerdict } from "@/test/builders/legality";
import type { LegalityViolation } from "./legality";
import {
  reportDeckProblems,
  type DeckLegalityCheck,
  type LocalDeckProblems,
} from "./legality-report";

const NO_LOCAL_PROBLEMS: LocalDeckProblems = {
  bannedCards: [],
  colorIdentityViolations: [],
  commanderRuleIssues: [],
};

function checked(
  ...violations: readonly LegalityViolation[]
): DeckLegalityCheck {
  return { status: "checked", verdict: aLegalityVerdict(...violations) };
}

describe("reportDeckProblems", () => {
  it("hands every ban to the server's verdict once it has judged the deck", () => {
    const report = reportDeckProblems({
      check: checked({ name: "Mana Crypt", reason: "banned" }),
      local: { ...NO_LOCAL_PROBLEMS, bannedCards: ["Mana Crypt", "Sol Ring"] },
      heldNames: new Set(["Mana Crypt", "Sol Ring"]),
    });

    expect(report.illegalCards).toEqual([
      {
        violation: { name: "Mana Crypt", reason: "banned" },
        outsideIdentity: false,
        brokenRules: [],
      },
    ]);
    expect(report.alert.bannedCards).toEqual([]);
  });

  it.each<[string, DeckLegalityCheck]>([
    ["has nothing to ask", { status: "off" }],
    ["did not run", { status: "failed" }],
    [
      "does not know the deck's format",
      {
        status: "checked",
        verdict: { kind: "unsupported_format", format: "canlander" },
      },
    ],
  ])(
    "leaves the browser's bans in the alert while the check %s",
    (_state, check) => {
      const local = { ...NO_LOCAL_PROBLEMS, bannedCards: ["Mana Crypt"] };

      const report = reportDeckProblems({
        check,
        local,
        heldNames: new Set(["Mana Crypt"]),
      });

      expect(report).toEqual({ illegalCards: [], alert: local });
    }
  );

  it("holds the browser's bans back while an answer is on its way, so that the alert does not flash", () => {
    const report = reportDeckProblems({
      check: { status: "checking", previous: null },
      local: {
        ...NO_LOCAL_PROBLEMS,
        bannedCards: ["Mana Crypt"],
        colorIdentityViolations: ["Shock"],
      },
      heldNames: new Set(["Mana Crypt", "Shock"]),
    });

    expect(report.alert).toEqual({
      ...NO_LOCAL_PROBLEMS,
      colorIdentityViolations: ["Shock"],
    });
  });

  it("names an off-colour card the server calls illegal once, in the server's verdict", () => {
    const report = reportDeckProblems({
      check: checked({ name: "Lightning Bolt", reason: "not_legal" }),
      local: {
        ...NO_LOCAL_PROBLEMS,
        colorIdentityViolations: ["Lightning Bolt", "Shock"],
      },
      heldNames: new Set(["Lightning Bolt", "Shock"]),
    });

    expect(report.illegalCards).toEqual([
      {
        violation: { name: "Lightning Bolt", reason: "not_legal" },
        outsideIdentity: true,
        brokenRules: [],
      },
    ]);
    expect(report.alert.colorIdentityViolations).toEqual(["Shock"]);
  });

  it("moves a commander rules problem with the card the server names, each rule once", () => {
    const signet = {
      cardId: "row-signet",
      cardName: "Arcane Signet",
      rule: "colorless-identity-mana",
    } as const;
    const tower = {
      cardId: "row-tower",
      cardName: "Command Tower",
      rule: "colorless-identity-mana",
    } as const;

    const report = reportDeckProblems({
      check: checked({ name: "Arcane Signet", reason: "unverified" }),
      local: {
        ...NO_LOCAL_PROBLEMS,
        commanderRuleIssues: [
          signet,
          { ...signet, cardId: "row-signet-2" },
          tower,
        ],
      },
      heldNames: new Set(["Arcane Signet", "Command Tower"]),
    });

    expect(report.illegalCards).toEqual([
      {
        violation: { name: "Arcane Signet", reason: "unverified" },
        outsideIdentity: false,
        brokenRules: ["colorless-identity-mana"],
      },
    ]);
    expect(report.alert.commanderRuleIssues).toEqual([tower]);
  });

  it("does not hold against a named card the rule another card breaks", () => {
    const report = reportDeckProblems({
      check: checked({ name: "Mana Crypt", reason: "banned" }),
      local: {
        ...NO_LOCAL_PROBLEMS,
        commanderRuleIssues: [
          {
            cardId: "row-tower",
            cardName: "Command Tower",
            rule: "colorless-identity-mana",
          },
        ],
      },
      heldNames: new Set(["Mana Crypt", "Command Tower"]),
    });

    expect(report.illegalCards.map((card) => card.brokenRules)).toEqual([[]]);
  });

  it("keeps naming, while a change is checked, the illegal cards the deck still holds", () => {
    const report = reportDeckProblems({
      check: {
        status: "checking",
        previous: aLegalityVerdict(
          { name: "Mana Crypt", reason: "banned" },
          { name: "Shahrazad", reason: "banned" }
        ),
      },
      local: {
        ...NO_LOCAL_PROBLEMS,
        bannedCards: ["Mana Crypt", "Time Vault"],
      },
      heldNames: new Set(["Mana Crypt", "Time Vault"]),
    });

    expect(report.illegalCards.map((card) => card.violation.name)).toEqual([
      "Mana Crypt",
    ]);
  });

  it("names a card held in two printings once, by the reason the server could prove", () => {
    const report = reportDeckProblems({
      check: checked(
        { name: "Mana Crypt", reason: "unverified" },
        { name: "Mana Crypt", reason: "banned" },
        { name: "Shahrazad", reason: "banned" },
        { name: "Shahrazad", reason: "unverified" }
      ),
      local: NO_LOCAL_PROBLEMS,
      heldNames: new Set(["Mana Crypt", "Shahrazad"]),
    });

    expect(report.illegalCards.map((card) => card.violation)).toEqual([
      { name: "Mana Crypt", reason: "banned" },
      { name: "Shahrazad", reason: "banned" },
    ]);
  });

  it("drops a banned-as-commander verdict while a change is checked, since the card may have left the command zone", () => {
    const report = reportDeckProblems({
      check: {
        status: "checking",
        previous: aLegalityVerdict({
          name: "Lumra, Bellow of the Woods",
          reason: "banned_as_commander",
        }),
      },
      local: NO_LOCAL_PROBLEMS,
      heldNames: new Set(["Lumra, Bellow of the Woods"]),
    });

    expect(report.illegalCards).toEqual([]);
  });

  it("drops a copy limit verdict while a change is checked, since the change may have cured it", () => {
    const report = reportDeckProblems({
      check: {
        status: "checking",
        previous: aLegalityVerdict({
          name: "Black Lotus",
          reason: "restricted_over_limit",
        }),
      },
      local: NO_LOCAL_PROBLEMS,
      heldNames: new Set(["Black Lotus"]),
    });

    expect(report.illegalCards).toEqual([]);
  });
});
