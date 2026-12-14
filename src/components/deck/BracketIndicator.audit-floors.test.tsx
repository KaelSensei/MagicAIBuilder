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
import { beforeAll, describe, expect, it } from "vitest";
import { comboDataOf } from "@/lib/deck/combo-data-of";
import {
  aCoreList,
  aCoreListWithOneGameChanger,
  aTwoCardInfinite,
  armageddon,
} from "@/lib/deck/testing/bracket-decks";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import {
  aDeckOf,
  definitionOf,
  loadAuditDialog,
  namesIn,
  openAudit,
  renderBadge,
} from "./testing/bracket-audit";

beforeAll(loadAuditDialog);

/** The builder's combo lookup for a list under ten names: disabled, so it never ran. */
const NEVER_LOOKED_UP = comboDataOf({
  data: undefined,
  isError: false,
  isEnabled: false,
});

/** Eight ramp spells and a draw spell: nine names, under the lookup's ten. */
function aNineCardList(): Deck {
  return aDeckOf(aCoreList().slice(37, 46));
}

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
      "1 Exact From Wizards' Game Changers list of December 14, 2026, as Scryfall's card data marks each card."
    );
    expect(namesIn(definitionOf(gameChangers, "Cards"))).toEqual([
      "Drannith Magistrate",
    ]);
    expect(definitionOf(gameChangers, "Floor")).toHaveTextContent("Bracket 3");
    const source = within(audit).getByRole("link", {
      name: "Wizards of the Coast, Commander Brackets beta update of October 21, 2025 (opens in a new tab)",
    });
    expect(source).toHaveAttribute(
      "href",
      "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025"
    );
    expect(source).toHaveAttribute("target", "_blank");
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
    // Exact, not a substring: the row once read "Not checked. Two-card combos: not checked. …".
    expect(definitionOf(combos, "Count").textContent).toBe(
      "Two-card combos: not checked. The estimate was made without combo data."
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
    expect(definitionOf(combos, "Count").textContent).toBe(
      "Two-card combos: still being checked. The estimate does not count them yet."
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

  it("says the combo floor was not checked for a list under ten cards, and why, and marks the audit incomplete (I-77 4.3)", async () => {
    renderBadge({ deck: aNineCardList(), comboData: NEVER_LOOKED_UP });
    const audit = await openAudit();

    const combos = within(audit).getByRole("listitem", {
      name: "Two-card combos",
    });
    expect(definitionOf(combos, "Count").textContent).toBe(
      "Two-card combos: not checked. The combo lookup starts once the commander and the main deck hold 10 different cards together."
    );
    expect(
      within(audit).getByText("Estimate without combo data.")
    ).toBeInTheDocument();
    expect(
      within(audit).getByText(
        "Incomplete audit: the two-card combo rule was not checked."
      )
    ).toBeInTheDocument();
    expect(within(audit).queryByText(/Commander Spellbook listed/)).toBeNull();
  });

  it("gives the reason a short list was not looked up in French", async () => {
    renderBadge({
      deck: aNineCardList(),
      comboData: NEVER_LOOKED_UP,
      locale: "fr",
    });
    const audit = await openAudit(
      "Comment cette estimation est-elle obtenue ?",
      "Audit de l'estimation du bracket"
    );

    const combos = within(audit).getByRole("listitem", {
      name: "Combos à deux cartes",
    });
    expect(definitionOf(combos, "Nombre").textContent).toBe(
      "Combos à deux cartes : non vérifiés. La recherche de combos commence quand le commandant et le deck principal comptent ensemble 10 cartes différentes."
    );
    expect(
      within(audit).getByText(
        "Audit incomplet : la règle des combos à deux cartes n'a pas été vérifiée."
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
