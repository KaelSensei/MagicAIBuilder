/**
 * The plan step of the AI wizard: what the player reviews before the build.
 *
 * The plan is not written by a model: it comes from fixed sentences, so the site can say them in
 * the player's language. The copilot still reads the English ones (`createDeckPlan`).
 */
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createDeckPlan, type DeckPlanRequest } from "@/lib/ai/deck-plan";
import { BRACKET_LEVELS } from "@/lib/constants/brackets";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckWizard } from "./DeckWizard";
import { DeckWizardPlan } from "./DeckWizardPlan";

/** The strategies the wizard offers, by the value it sends. */
const STRATEGIES = [
  "Aggro",
  "Control",
  "Combo",
  "Midrange",
  "Tokens",
  "Sacrifice",
  "Ramp",
  "Voltron",
] as const;

const REQUEST: DeckPlanRequest = {
  budget: 50,
  colors: ["W", "U"],
  strategy: "Aggro",
  commanderName: null,
  bracket: 3,
};

function showPlan(locale: TestLocale, request: Partial<DeckPlanRequest> = {}) {
  return renderWithProviders(
    <DeckWizardPlan request={{ ...REQUEST, ...request }} />,
    { locale }
  );
}

/** Every sentence of the plan step, one per element that holds text of its own. */
function sentences(container: HTMLElement): readonly string[] {
  return [...container.querySelectorAll("p, li, dt, dd")].map(
    (element) => element.textContent ?? ""
  );
}

async function choose(choice: string | RegExp): Promise<void> {
  fireEvent.click(await screen.findByRole("button", { name: choice }));
  fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
}

describe("DeckWizard plan step", () => {
  it("states the plan in French to a player on the French site", async () => {
    renderWithProviders(
      <DeckWizard open onClose={vi.fn()} onComplete={vi.fn()} />,
      { locale: "fr" }
    );
    await choose(/^Budget /);
    await choose("Bleu");
    await choose(/^Aggro /);
    await choose(/Catégorie 3 :/);
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Passer et laisser l’IA choisir",
      })
    );

    expect(
      await screen.findByText(
        "Mettre la pression tôt, garder une courbe de mana basse et transformer cette avance en dégâts de combat mortels."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Terrains")).toBeInTheDocument();
    expect(screen.getByText("Aucune carte à plus de 50 $")).toBeInTheDocument();
    expect(
      screen.getByText("Uniquement des cartes de l’identité de couleur : Bleu")
    ).toBeInTheDocument();
  });

  it.each(STRATEGIES)("says nothing of the %s plan in English", (strategy) => {
    const english = createDeckPlan({ ...REQUEST, strategy });
    const { container } = showPlan("fr", { strategy });
    const shown = sentences(container);

    // "Protection" and "Interaction" are the same word in both languages.
    const inBoth = new Set(["Protection", "Interaction"]);
    const englishLines = [
      english.gameplan,
      ...english.winConditions,
      ...english.roles.map(({ role }) => role),
      ...english.constraints,
    ].filter((line) => !inBoth.has(line));
    expect(shown.filter((line) => englishLines.includes(line))).toEqual([]);
    expect(shown.length).toBeGreaterThanOrEqual(englishLines.length);
  });

  it.each(BRACKET_LEVELS)(
    "shows in English the very plan the copilot reads, at Bracket %i",
    (bracket) => {
      const strategy = STRATEGIES[bracket];
      const plan = createDeckPlan({ ...REQUEST, strategy, bracket });
      const { container } = showPlan("en", { strategy, bracket });

      expect(sentences(container)).toEqual([
        plan.gameplan,
        ...plan.winConditions,
        ...plan.roles.flatMap(({ role, target }) => [role, target]),
        ...plan.constraints,
      ]);
    }
  );

  it("names the commander the player chose, and no price cap when there is none", () => {
    showPlan("fr", { commanderName: "Talrand, Sky Summoner", budget: null });

    expect(
      screen.getByText("Commandant : Talrand, Sky Summoner")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Cartes accessibles de préférence, sans prix maximal")
    ).toBeInTheDocument();
  });
});

describe("DeckWizard budget labels", () => {
  it.each([
    [
      "fr",
      [
        "Budget Aucune carte à plus de 50 $",
        "Modéré Aucune carte à plus de 200 $",
        "Compétitif Aucune carte à plus de 500 $",
        "Sans limite Aucun prix maximal par carte",
      ],
      "Le prix le plus élevé d’une carte, pas celui du deck entier.",
    ],
    [
      "en",
      [
        "Budget No card over $50",
        "Moderate No card over $200",
        "Competitive No card over $500",
        "No Limit No price cap per card",
      ],
      "The most one card may cost, not the price of the whole deck.",
    ],
  ] as const)(
    "says in %s that the cap is the price of one card",
    (locale, options, subtitle) => {
      renderWithProviders(
        <DeckWizard open onClose={vi.fn()} onComplete={vi.fn()} />,
        { locale }
      );

      for (const name of options) {
        expect(screen.getByRole("button", { name })).toBeInTheDocument();
      }
      expect(screen.getByText(subtitle)).toBeInTheDocument();
    }
  );
});
