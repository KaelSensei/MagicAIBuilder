/**
 * The bracket audit the builder's badge opens: its heuristic part, a list
 * under 60 cards, and the badge on every count (I-77 slice 2, requirements
 * 2.2 to 2.6, 3.2 and 3.4).
 *
 * Sociable, through the shared harness (`testing/bracket-audit`): each
 * fixture deck goes through `computeDeckStats`, `explainBracket` and
 * `scoreBracket` as the builder runs them. Nothing is mocked.
 */
import { screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { assessed } from "@/lib/deck/testing/bracket-assessments";
import {
  aCoreList,
  aCoreListWithOneGameChanger,
  aCreature,
  aThirtyCardList,
  armageddon,
} from "@/lib/deck/testing/bracket-decks";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import {
  aDeckOf,
  definitionOf,
  HEURISTIC_DECIDES,
  loadAuditDialog,
  openAudit,
  renderBadge,
} from "./testing/bracket-audit";

beforeAll(loadAuditDialog);

/** A board wipe the owner filed as one: the removal term weighs it 1.5. */
function aBoardWipe(): DeckCard {
  return aDeckCard({
    id: "wrath",
    name: "Wrath of God",
    cmc: 4,
    typeLine: "Sorcery",
    oracleText: "Destroy all creatures. They can't be regenerated.",
    category: "boardWipe",
  });
}

describe("the bracket audit — the heuristic decides", () => {
  it("writes the sum of the five terms and names the heuristic as the block that decided", async () => {
    renderBadge({ deck: aDeckOf(aCoreList()) });
    const audit = await openAudit();

    expect(within(audit).getByText(HEURISTIC_DECIDES)).toBeInTheDocument();
    expect(
      within(audit).getByText("Heuristic: (2 + 2 + 2 + 1 + 1) ÷ 5 = 1.6 → 2")
    ).toBeInTheDocument();
  });

  it("shows each term's inputs with their badges, its bounds, its score and its cards with the rule that placed each", async () => {
    renderBadge({ deck: aDeckOf(aCoreList()) });
    const audit = await openAudit();

    const ramp = within(audit).getByRole("listitem", { name: "Ramp, score 2" });
    expect(definitionOf(ramp, "Ramp cards")).toHaveTextContent(
      "8 Estimated Matched by our Oracle-text rules: categories/ramp."
    );
    expect(definitionOf(ramp, "Average mana value")).toHaveTextContent(
      /^3\.65 Exact From printed card data \(Scryfall\), with no date recorded\./
    );
    expect(
      within(ramp).getByText(
        "Ramp cards: 8 against bounds 5 / 8 / 12; more is stronger; a value equal to a bound does not pass it."
      )
    ).toBeInTheDocument();
    expect(
      within(ramp).getByText(
        "Average mana value: 3.65 against bounds 2.5 / 3 / 3.5; lower is stronger; a value equal to a bound passes it."
      )
    ).toBeInTheDocument();
    expect(
      within(ramp).getByText("Mana Rock 0: rule categories/ramp")
    ).toBeInTheDocument();
  });

  it("prints the weighted removal the bounds compare: six spells and a board wipe weigh 7.5", async () => {
    renderBadge({ deck: aDeckOf([...aCoreList().slice(0, -1), aBoardWipe()]) });
    const audit = await openAudit();

    const removal = within(audit).getByRole("listitem", {
      name: "Removal, score 3",
    });
    expect(
      within(removal).getByText(
        "Removal, each board wipe weighing 1.5: 7.5 against bounds 4 / 7 / 10; more is stronger; a value equal to a bound does not pass it."
      )
    ).toBeInTheDocument();
  });

  it("writes a single bound in the singular", async () => {
    renderBadge({ deck: aDeckOf(aCoreList()) });
    const audit = await openAudit();

    const winSpeed = within(audit).getByRole("listitem", {
      name: "Win Speed, score 1",
    });
    expect(
      within(winSpeed).getByText(
        "Win conditions: 0 against bound 2; more is stronger; a value equal to a bound does not pass it."
      )
    ).toBeInTheDocument();
  });

  it("marks the average mana value in each term that reads it, and nowhere else", async () => {
    renderBadge({ deck: aDeckOf(aCoreList()) });
    const audit = await openAudit();

    for (const term of [
      "Ramp, score 2",
      "Win Speed, score 1",
      "Avg CMC, score 1",
    ]) {
      expect(
        definitionOf(
          within(audit).getByRole("listitem", { name: term }),
          "Average mana value"
        )
      ).toHaveTextContent("Shared: several terms read it.");
    }
    expect(
      definitionOf(
        within(audit).getByRole("listitem", { name: "Ramp, score 2" }),
        "Ramp cards"
      )
    ).not.toHaveTextContent("Shared");
  });

  it("says which cards the owner placed in a term, and how many", async () => {
    const movedBear: DeckCard = {
      ...aCreature(0),
      id: "moved-bear",
      category: "ramp",
    };
    renderBadge({ deck: aDeckOf([...aCoreList(), movedBear]) });
    const audit = await openAudit();

    const ramp = within(audit).getByRole("listitem", { name: "Ramp, score 2" });
    expect(within(ramp).getByText("Bear 0: placed by you")).toBeInTheDocument();
    expect(within(ramp).getByText("1 card placed by you")).toBeInTheDocument();
  });
});

describe("the bracket audit — a list under 60 cards", () => {
  it("shows the floors only and says the list has too few cards for the heuristic part", async () => {
    renderBadge({ deck: aDeckOf(aThirtyCardList()) });
    const audit = await openAudit();

    expect(
      within(audit).getByText(
        "Estimate = the floor (1) = 1: too few cards for the heuristic part, so the official floors decided."
      )
    ).toBeInTheDocument();
    expect(
      within(audit).getByText(
        "This list has 30 cards: too few cards for the heuristic part, so only the official rules above set the estimate."
      )
    ).toBeInTheDocument();
    expect(within(audit).queryByText(/^Heuristic: \(/)).toBeNull();
    expect(
      within(audit).queryByRole("listitem", { name: /, score \d$/ })
    ).toBeNull();
  });

  it("puts on the badge the estimate the audit explains, not the heuristic reading", () => {
    renderBadge({ deck: aDeckOf(aThirtyCardList()) });

    const header = screen.getByText("Estimated bracket").parentElement;
    if (header === null) throw new Error("the badge has a header");
    expect(within(header).getByText("1")).toBeInTheDocument();
    expect(within(header).getByText("Exhibition")).toBeInTheDocument();
  });
});

describe("the bracket audit — badges", () => {
  it("puts a badge on every count it shows (I-77 3.4)", async () => {
    const deck = aDeckOf([...aCoreListWithOneGameChanger(), armageddon()]);
    renderBadge({ deck });
    const audit = await openAudit();

    const counts = within(audit)
      .getAllByRole("definition")
      .filter((value) => /^\d/.test(value.textContent ?? ""));
    const assessment = assessed(deck);
    const countsHeld =
      assessment.floors.length +
      1 +
      assessment.heuristicPart.terms.flatMap((term) => term.inputs).length;

    expect(counts).toHaveLength(countsHeld);
    expect(
      counts.filter(
        (value) =>
          !/^[\d.]+ (Exact|Sourced|Estimated) /.test(value.textContent ?? "")
      )
    ).toEqual([]);
  });
});
