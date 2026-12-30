import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { z } from "zod";
import { DORMANT_LOCALES } from "@/i18n/routing";
import type { BracketScore } from "@/lib/deck/analysis-types";
import { anAssessmentEstimating } from "@/lib/deck/testing/bracket-assessments";
import { renderWithIntl, renderWithProviders } from "@/test/render";
import { BracketIndicator } from "./BracketIndicator";

const score: BracketScore = {
  overall: 2,
  dimensions: { ramp: 2, draw: 3, removal: 1, winSpeed: 1, avgCmc: 2 },
  gameChangers: 0,
  twoCardInfiniteCombos: 0,
  warnings: [{ kind: "colorIdentity", names: ["Lightning Bolt"] }],
};

/** The estimate the badge shows: the assessment's, the score's own reading aside. */
const assessment = anAssessmentEstimating(score.overall);

describe("BracketIndicator warnings", () => {
  it("dismisses the warning list and restores it on request", () => {
    renderWithIntl(<BracketIndicator score={score} assessment={assessment} />);

    expect(screen.getByText(/color identity violations/i)).toBeDefined();
    expect(
      screen.getByRole("heading", { name: /legality errors/i })
    ).toBeDefined();
    fireEvent.click(
      screen.getByRole("button", { name: /dismiss deck warnings/i })
    );
    expect(screen.queryByText(/color identity violations/i)).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: /toggle deck warnings/i })
    );
    expect(screen.getByText(/color identity violations/i)).toBeDefined();
  });

  it("shows changed warnings after the current list was dismissed", () => {
    const { rerender } = renderWithProviders(
      <BracketIndicator score={score} assessment={assessment} />
    );
    fireEvent.click(
      screen.getByRole("button", { name: /dismiss deck warnings/i })
    );

    rerender(
      <BracketIndicator
        assessment={assessment}
        score={{
          ...score,
          warnings: [{ kind: "incompleteDeck", count: 90, deckSize: 100 }],
        }}
      />
    );

    expect(screen.getByText(/deck has only 90\/100 cards/i)).toBeDefined();
  });

  it("announces legality failures separately from optional strategy advice", () => {
    renderWithIntl(
      <BracketIndicator
        assessment={assessment}
        score={{
          ...score,
          warnings: [
            { kind: "colorIdentity", names: ["Lightning Bolt"] },
            { kind: "lowRamp", count: 4, advised: { min: 8, max: 12 } },
          ],
        }}
      />
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      /color identity violations/i
    );
    expect(
      screen.getByRole("region", { name: /optional deck advice/i })
    ).toHaveTextContent(/low ramp count/i);
    expect(
      screen.getByRole("region", { name: /optional deck advice/i })
    ).toHaveTextContent(/low ramp count/i);
  });
});

/**
 * The header that shows the displayed bracket's number and name, found by its
 * label: "Estimated bracket", or "Set by you" over a manual override.
 */
function bracketHeader(label = "Estimated bracket"): HTMLElement {
  const header = screen.getByText(label).parentElement;
  if (!header) throw new Error("bracket header not rendered");
  return header;
}

describe("the badge's labels (I-77 1.2, 1.4)", () => {
  it("labels its number as the estimated bracket, marked beta, never as a score", () => {
    renderWithIntl(<BracketIndicator score={score} assessment={assessment} />);

    expect(within(bracketHeader()).getByText("2")).toBeInTheDocument();
    expect(within(bracketHeader()).getByText("Beta")).toBeInTheDocument();
    expect(
      screen.getByText("Estimated from the deck list")
    ).toBeInTheDocument();
    expect(screen.queryByText("Bracket Score")).toBeNull();
    expect(screen.queryByText("Auto-calculated from deck rules")).toBeNull();
  });

  it("labels the estimate and the beta in French", () => {
    renderWithIntl(<BracketIndicator score={score} assessment={assessment} />, {
      locale: "fr",
    });

    expect(
      within(bracketHeader("Bracket estimé")).getByText("Bêta")
    ).toBeInTheDocument();
    expect(screen.getByText("Estimé à partir de la liste")).toBeInTheDocument();
  });

  it("labels a bracket set by hand as set by you, not as estimated, and offers the estimate back", () => {
    renderWithIntl(
      <BracketIndicator
        score={score}
        assessment={assessment}
        manualBracket={4}
        onManualBracketChange={vi.fn()}
      />
    );

    expect(
      within(bracketHeader("Set by you")).getByText("4")
    ).toBeInTheDocument();
    expect(
      within(bracketHeader("Set by you")).getByText("Beta")
    ).toBeInTheDocument();
    expect(screen.queryByText("Estimated bracket")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Back to the estimated bracket" })
    ).toBeInTheDocument();
  });
});

describe("BracketIndicator official brackets", () => {
  it.each([
    { overall: 1, name: "Exhibition" },
    { overall: 2, name: "Battlecruiser" },
    { overall: 3, name: "Clash" },
    { overall: 4, name: "High-Power" },
  ] as const)(
    "names Bracket $overall with its official name, $name",
    ({ overall, name }) => {
      renderWithIntl(
        <BracketIndicator
          score={score}
          assessment={anAssessmentEstimating(overall)}
        />
      );
      expect(within(bracketHeader()).getByText(name)).toBeInTheDocument();
    }
  );

  it("names the brackets with the official French names", () => {
    renderWithIntl(
      <BracketIndicator
        score={score}
        assessment={assessment}
        targetBracket={3}
      />,
      { locale: "fr" }
    );
    expect(screen.getByText("Battlecruiser")).toBeInTheDocument();
    expect(screen.getByText("Affrontement")).toBeInTheDocument();
  });

  it("offers all five brackets, Unlimited included, as a manual override", () => {
    const onManualBracketChange = vi.fn();
    renderWithIntl(
      <BracketIndicator
        assessment={assessment}
        score={score}
        onManualBracketChange={onManualBracketChange}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Override" }));
    for (const name of [
      "Bracket 1: Exhibition",
      "Bracket 2: Battlecruiser",
      "Bracket 3: Clash",
      "Bracket 4: High-Power",
      "Bracket 5: Unlimited",
    ]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    fireEvent.click(
      screen.getByRole("button", { name: "Bracket 5: Unlimited" })
    );
    expect(onManualBracketChange).toHaveBeenCalledWith(5);
  });

  // I-64 requirement 4.5: each name was in the hover title of its number.
  it("writes the names of the five brackets under their numbers", () => {
    renderWithIntl(
      <BracketIndicator
        assessment={assessment}
        score={score}
        onManualBracketChange={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Override" }));

    expect(
      screen.getByText(
        "1 Exhibition · 2 Battlecruiser · 3 Clash · 4 High-Power · 5 Unlimited"
      )
    ).toBeVisible();
  });

  it("shows an Unlimited manual override as Bracket 5", () => {
    renderWithIntl(
      <BracketIndicator
        score={score}
        assessment={assessment}
        manualBracket={5}
      />
    );
    expect(
      within(bracketHeader("Set by you")).getByText("5")
    ).toBeInTheDocument();
    expect(
      within(bracketHeader("Set by you")).getByText("Unlimited")
    ).toBeInTheDocument();
  });

  it("explains a two-card combo with the official rule, not a Rules Committee rule", () => {
    renderWithIntl(
      <BracketIndicator
        assessment={assessment}
        score={{ ...score, overall: 3, twoCardInfiniteCombos: 1 }}
      />
    );
    expect(
      screen.getByText(
        "1 infinite 2-card combo → Bracket 4 minimum (none in Brackets 1–3)"
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/RC rule/)).not.toBeInTheDocument();
  });

  it("explains a two-card combo in French", () => {
    renderWithIntl(
      <BracketIndicator
        assessment={assessment}
        score={{ ...score, overall: 3, twoCardInfiniteCombos: 2 }}
      />,
      { locale: "fr" }
    );
    expect(
      screen.getByText(
        "2 combos infinis à 2 cartes → Bracket 4 minimum (aucun en brackets 1–3)"
      )
    ).toBeInTheDocument();
  });
});

// Issue #1840: the badge reads the same combo lookup as the "To reach
// Bracket N" list, through `comboDataOf`, and says the same thing about it.
describe("BracketIndicator combo lookup", () => {
  const PENDING =
    "Two-card combos: still being checked. The estimate does not count them yet.";
  const FAILED =
    "Two-card combos: not checked. The estimate was made without combo data.";

  it("says combos are still being checked while the lookup has not answered", () => {
    renderWithIntl(
      <BracketIndicator
        score={score}
        assessment={assessment}
        comboData={{ kind: "pending" }}
      />
    );
    expect(screen.getByText(PENDING)).toBeInTheDocument();
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("says combos were not checked once the lookup fails", () => {
    renderWithIntl(
      <BracketIndicator
        score={score}
        assessment={assessment}
        comboData={{ kind: "unavailable" }}
      />
    );
    expect(screen.getByText(FAILED)).toBeInTheDocument();
    expect(screen.queryByText(PENDING)).toBeNull();
  });

  it("says the combo lookup has not run on a list under ten cards, as the audit says (I-77 4.3)", () => {
    renderWithIntl(
      <BracketIndicator
        score={score}
        assessment={assessment}
        comboData={{ kind: "notLookedUp" }}
      />
    );
    expect(
      screen.getByText(
        "Two-card combos: not checked. The combo lookup starts once the commander and the main deck hold 10 different cards together."
      )
    ).toBeInTheDocument();
  });

  it("adds no note once the lookup answered", () => {
    renderWithIntl(
      <BracketIndicator
        assessment={assessment}
        score={score}
        comboData={{ kind: "found", combos: [], fetchedAt: null }}
      />
    );
    expect(screen.queryByText(/^Two-card combos:/)).toBeNull();
  });

  it("says combos are being checked in French", () => {
    renderWithIntl(
      <BracketIndicator
        score={score}
        assessment={assessment}
        comboData={{ kind: "pending" }}
      />,
      { locale: "fr" }
    );
    expect(
      screen.getByText(
        "Combos à deux cartes : vérification en cours. L'estimation ne les compte pas encore."
      )
    ).toBeInTheDocument();
  });
});

const BRACKET_CATALOG = z.object({
  bracket: z.object({
    name: z.record(z.string(), z.string()),
    infiniteCombos: z.string(),
  }),
});

/** @returns the bracket names and the two-card combo rule of a locale's deck catalog */
function bracketRuleCopy(locale: string) {
  const file = join(__dirname, "..", "..", "messages", locale, "deck.json");
  const { bracket } = BRACKET_CATALOG.parse(
    JSON.parse(readFileSync(file, "utf8"))
  );
  return { name: bracket.name, infiniteCombos: bracket.infiniteCombos };
}

// The guide gives official bracket names only in English and French. Dormant
// catalogs keep the English copy until a native speaker reviews them.
describe("bracket names in dormant catalogs", () => {
  it.each(DORMANT_LOCALES)(
    "match the official English copy in %s",
    (locale) => {
      expect(bracketRuleCopy(locale)).toEqual(bracketRuleCopy("en"));
    }
  );
});

// I-49 requirement 6.1: no script has to run for a bar to have its size.
describe("BracketIndicator bars", () => {
  it("draws the bracket scale and the five term bars in full on the first frame, and fills them only where motion is welcome", () => {
    const { container } = renderWithIntl(
      <BracketIndicator score={score} assessment={assessment} />
    );

    const marks = [
      ...container.querySelectorAll<HTMLElement>(
        '[class~="motion-safe:animate-chart-fill"]'
      ),
    ];

    // Five brackets, then five terms scored from 1 to 4.
    expect(marks).toHaveLength(5 + 5 * 4);
    expect(marks.filter((mark) => mark.style.transform !== "")).toEqual([]);
  });
});
