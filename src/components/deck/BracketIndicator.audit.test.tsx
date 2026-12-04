/**
 * The bracket audit the builder's badge opens (I-77 slice 2, requirements
 * 1.2 to 1.6, 2.1 to 2.7, 3.1 to 3.4 and 4.1 to 4.3).
 *
 * Sociable: each fixture deck goes through `computeDeckStats`,
 * `explainBracket` and `scoreBracket` as the builder runs them, and the audit
 * is opened from `BracketIndicator` as a player opens it. Nothing is mocked.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";
import { scoreBracket } from "@/lib/deck/bracket";
import { explainBracket, type ComboData } from "@/lib/deck/explain-bracket";
import { computeDeckStats } from "@/lib/deck/stats";
import {
  aCoreList,
  aCoreListWithOneGameChanger,
  aCreature,
  aThirtyCardList,
  aTwoCardInfinite,
  armageddon,
  cards,
} from "@/lib/deck/testing/bracket-decks";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { BracketIndicator } from "./BracketIndicator";

const NO_COMBO: ComboData = { kind: "found", combos: [], fetchedAt: null };

const HEURISTIC_DECIDES =
  "Estimate = the higher of the floor (1) and the heuristic (2) = 2. The heuristic part decided.";

interface BadgeCase {
  readonly deck: Deck;
  readonly comboData?: ComboData;
  readonly locale?: TestLocale;
}

/** The deck's assessment, as `useDeckBracketAssessment` computes it. */
function assess(deck: Deck, comboData: ComboData): BracketAssessment {
  const assessment = explainBracket({
    deck,
    stats: computeDeckStats(deck),
    comboData,
  });
  if (assessment === null) throw new Error("a Commander deck is assessed");
  return assessment;
}

/** Renders the builder's badge for this deck, fed as the builder feeds it. */
function renderBadge({ deck, comboData = NO_COMBO, locale }: BadgeCase) {
  const stats = computeDeckStats(deck);
  renderWithProviders(
    <BracketIndicator
      score={scoreBracket(deck, stats)}
      assessment={assess(deck, comboData)}
      comboData={comboData}
      targetBracket={deck.targetBracket}
      manualBracket={deck.manualBracket}
    />,
    { locale }
  );
}

/** Opens the audit from the badge, as a pointer does, and returns the dialog. */
async function openAudit(
  trigger = "How is this estimated?",
  title = "Bracket estimate audit"
): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole("button", { name: trigger }));
  return screen.findByRole("dialog", { name: title });
}

/** The `dd` a `dt` labelled `label` describes inside `scope`. */
function definitionOf(scope: HTMLElement, label: string): HTMLElement {
  const term = within(scope)
    .getAllByRole("term")
    .find((element) => element.textContent === label);
  const definition = term?.nextElementSibling;
  if (!(definition instanceof HTMLElement)) {
    throw new Error(`no "${label}" in the audit`);
  }
  return definition;
}

/** The card names listed in a value, in order. */
function namesIn(definition: HTMLElement): readonly (string | null)[] {
  return within(definition)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

function aDeckOf(
  deckCards: readonly DeckCard[],
  overrides: Partial<Deck> = {}
): Deck {
  return aDeck({ cards: [...deckCards], ...overrides });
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
      /^3\.65 Exact From printed card data \(Scryfall\)\./
    );
    expect(
      within(ramp).getByText("Ramp cards: bounds 5 / 8 / 12; more is stronger.")
    ).toBeInTheDocument();
    expect(
      within(ramp).getByText(
        "Average mana value: bounds 2.5 / 3 / 3.5; lower is stronger."
      )
    ).toBeInTheDocument();
    expect(
      within(ramp).getByText("Mana Rock 0: rule categories/ramp")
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

    const header = screen.getByText("Bracket Score").parentElement;
    if (header === null) throw new Error("the badge has a header");
    expect(within(header).getByText("1")).toBeInTheDocument();
    expect(within(header).getByText("Exhibition")).toBeInTheDocument();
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

describe("the bracket audit — the player's own bracket", () => {
  it("keeps a manual override beside the estimate, and still shows the audit", async () => {
    renderBadge({ deck: aDeckOf(aCoreList(), { manualBracket: 4 }) });
    const audit = await openAudit();

    expect(
      within(audit).getByText(
        "Set by you: Bracket 4. The estimate is computed from the list and does not change with your choice."
      )
    ).toBeInTheDocument();
    expect(within(audit).getByText(HEURISTIC_DECIDES)).toBeInTheDocument();
  });

  it("says a declared Bracket 5 is not estimated: the estimate stops at 4", async () => {
    const tenGameChangers = cards(10, (i): DeckCard => ({
      ...aCreature(i, 1),
      id: `gc-${i}`,
      isGameChanger: true,
    }));
    renderBadge({
      deck: aDeckOf([...aCoreList().slice(0, -10), ...tenGameChangers], {
        targetBracket: 5,
      }),
    });
    const audit = await openAudit();

    expect(
      within(audit).getByText(
        "Bracket 5 is declared, not estimated: a list cannot show the cEDH intent that sets it apart, so the estimate stops at Bracket 4."
      )
    ).toBeInTheDocument();
    expect(within(audit).getByText(/^Estimate = .* = 4\./)).toBeInTheDocument();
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
    const assessment = assess(deck, NO_COMBO);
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

describe("the bracket audit — keyboard", () => {
  it("opens from the badge with the keyboard and gives focus back to it on close", async () => {
    const user = userEvent.setup();
    renderBadge({ deck: aDeckOf(aCoreList()) });
    const trigger = screen.getByRole("button", {
      name: "How is this estimated?",
    });

    trigger.focus();
    await user.keyboard("{Enter}");
    expect(
      await screen.findByRole("dialog", { name: "Bracket estimate audit" })
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});

describe("the bracket audit — in French", () => {
  it("writes the result line, the floors, the badges and the unchecked combo floor in French", async () => {
    renderBadge({
      deck: aDeckOf(aCoreListWithOneGameChanger(), { targetBracket: 2 }),
      comboData: { kind: "unavailable" },
      locale: "fr",
    });
    const audit = await openAudit(
      "Comment cette estimation est-elle obtenue ?",
      "Audit de l'estimation du bracket"
    );

    expect(
      within(audit).getByText(
        "Estimation = le plus élevé entre le plancher (3) et l'heuristique (2) = 3. Les planchers officiels ont décidé."
      )
    ).toBeInTheDocument();
    expect(
      within(audit).getByRole("heading", { name: "Planchers officiels" })
    ).toBeInTheDocument();
    const gameChangers = within(audit).getByRole("listitem", {
      name: "Game Changers",
    });
    expect(definitionOf(gameChangers, "Nombre")).toHaveTextContent(/^1 Exact /);
    const combos = within(audit).getByRole("listitem", {
      name: "Combos à deux cartes",
    });
    expect(definitionOf(combos, "Nombre")).toHaveTextContent(
      "Non vérifié. Combos à deux cartes : non vérifiés. L'estimation a été faite sans les données de combos."
    );
    expect(
      within(audit).getByText("Estimation sans données de combos.")
    ).toBeInTheDocument();
    expect(within(audit).getByText("Bracket estimé")).toBeInTheDocument();
    expect(within(audit).getByText("Bêta")).toBeInTheDocument();
  });
});
