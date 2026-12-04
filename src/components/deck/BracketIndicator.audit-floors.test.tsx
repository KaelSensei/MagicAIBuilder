/**
 * The bracket audit the builder's badge opens: its official floors, its combo
 * floor while combo data is missing, and what it cannot see (I-77 slice 2,
 * requirements 2.1, 3.1, 4.1 to 4.3).
 *
 * Sociable, through the shared harness (`testing/bracket-audit`): each
 * fixture deck goes through `computeDeckStats`, `explainBracket` and
 * `scoreBracket` as the builder runs them. Nothing is mocked.
 */
import { within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  aCoreList,
  aCoreListWithOneGameChanger,
  aTwoCardInfinite,
  armageddon,
} from "@/lib/deck/testing/bracket-decks";
import { aDeckCard } from "@/test/builders/card";
import {
  aDeckOf,
  definitionOf,
  namesIn,
  openAudit,
  renderBadge,
} from "./testing/bracket-audit";

describe("the bracket audit — the floor decides", () => {
  it("shows a Game Changer lifting a heuristic 2 to an estimate of 3, with its rule, source, count, badge, card and floor", async () => {
    renderBadge({
      deck: aDeckOf(aCoreListWithOneGameChanger(), { targetBracket: 2 }),
    });
    const audit = await openAudit();

    expect(
      within(audit).getByText(
        "Estimate = the higher of the floor (3) and the heuristic (2) = 3. The official floors decided."
      )
    ).toBeInTheDocument();
    const gameChangers = within(audit).getByRole("listitem", {
      name: "Game Changers",
    });
    expect(definitionOf(gameChangers, "Count")).toHaveTextContent(
      "1 Exact From Wizards' Game Changers list, as Scryfall's card data marks each card."
    );
    expect(namesIn(definitionOf(gameChangers, "Cards"))).toEqual([
      "Drannith Magistrate",
    ]);
    expect(definitionOf(gameChangers, "Floor")).toHaveTextContent("Bracket 3");
    expect(
      within(audit).getByRole("link", {
        name: "Wizards of the Coast, Commander Brackets beta update of October 21, 2025",
      })
    ).toHaveAttribute(
      "href",
      "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025"
    );
  });

  it("calls the bracket estimated and beta, never the player's own", async () => {
    renderBadge({ deck: aDeckOf(aCoreList()) });
    const audit = await openAudit();

    expect(within(audit).getByText("Estimated bracket")).toBeInTheDocument();
    expect(within(audit).getByText("Beta")).toBeInTheDocument();
    expect(within(audit).queryByText(/your bracket/i)).toBeNull();
  });

  it("says mass land denial is shown for the record, not counted in the estimate by method version 1", async () => {
    renderBadge({ deck: aDeckOf([...aCoreList().slice(0, -1), armageddon()]) });
    const audit = await openAudit();

    const massLandDenial = within(audit).getByRole("listitem", {
      name: "Mass land denial",
    });
    expect(namesIn(definitionOf(massLandDenial, "Cards"))).toEqual([
      "Armageddon",
    ]);
    expect(definitionOf(massLandDenial, "Floor")).toHaveTextContent(
      "Bracket 4"
    );
    expect(massLandDenial).toHaveTextContent(
      "Shown for the record: method version 1 does not count this floor in the estimate."
    );
    expect(
      within(audit).getByRole("listitem", { name: "Game Changers" })
    ).not.toHaveTextContent(/Shown for the record/);
  });
});

describe("the bracket audit — combo data missing", () => {
  it("reads the combo floor as not checked, the estimate as made without combo data, and the audit as incomplete once the lookup failed", async () => {
    renderBadge({
      deck: aDeckOf(aCoreList()),
      comboData: { kind: "unavailable" },
    });
    const audit = await openAudit();

    const combos = within(audit).getByRole("listitem", {
      name: "Two-card combos",
    });
    expect(definitionOf(combos, "Count")).toHaveTextContent(
      "Not checked. Two-card combos: not checked. The estimate was made without combo data."
    );
    expect(
      within(audit).getByText("Estimate without combo data.")
    ).toBeInTheDocument();
    expect(
      within(audit).getByText(
        "Incomplete audit: the two-card combo rule was not checked."
      )
    ).toBeInTheDocument();
    expect(within(audit).queryByText(/^Complete/)).toBeNull();
  });

  it("says the combo check is still running while the lookup has not answered", async () => {
    renderBadge({
      deck: aDeckOf(aCoreList()),
      comboData: { kind: "pending" },
    });
    const audit = await openAudit();

    const combos = within(audit).getByRole("listitem", {
      name: "Two-card combos",
    });
    expect(definitionOf(combos, "Count")).toHaveTextContent(
      "Not checked. Two-card combos: still being checked. The estimate does not count them yet."
    );
    expect(
      within(audit).getByText(
        "Estimate without combo data yet: the combo check is still running."
      )
    ).toBeInTheDocument();
    expect(
      within(audit).getByText(
        "Incomplete audit: the two-card combo rule was not checked."
      )
    ).toBeInTheDocument();
  });

  it("names the date Commander Spellbook's combos were looked up on, beside the combo count", async () => {
    renderBadge({
      deck: aDeckOf(aCoreList()),
      comboData: {
        kind: "found",
        combos: [aTwoCardInfinite("Dramatic Reversal", "Isochron Scepter")],
        fetchedAt: "2026-12-04T09:30:00.000Z",
      },
    });
    const audit = await openAudit();

    const combos = within(audit).getByRole("listitem", {
      name: "Two-card combos",
    });
    expect(definitionOf(combos, "Count")).toHaveTextContent(
      "1 Estimated Combos Commander Spellbook listed on December 4, 2026, read by our rules: combos/twoCardInfinite."
    );
    expect(namesIn(definitionOf(combos, "Cards"))).toEqual([
      "Dramatic Reversal",
      "Isochron Scepter",
    ]);
  });
});

describe("the bracket audit — what it cannot see", () => {
  it("lists the cards no rule classifies by name, and the fixed blind spots", async () => {
    renderBadge({
      deck: aDeckOf([
        ...aCoreList(),
        aDeckCard({ id: "odd-1", name: "Zuran Orb" }),
        aDeckCard({ id: "odd-2", name: "Aether Vial" }),
      ]),
    });
    const audit = await openAudit();

    const unclassified = within(audit).getByRole("region", {
      name: "Cards no rule classifies",
    });
    expect(
      within(unclassified)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["Aether Vial", "Zuran Orb"]);
    const blindSpots = within(audit).getByRole("region", {
      name: "What this estimate cannot see",
    });
    expect(within(blindSpots).getAllByRole("listitem")).toHaveLength(6);
    expect(blindSpots).toHaveTextContent(
      "How early a combo can come up: Bracket 3 allows two-card combos only from turn 6."
    );
  });
});
