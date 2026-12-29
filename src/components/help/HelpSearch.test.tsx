/**
 * The search box of the help index (I-64 requirement 6): what a player reads,
 * hears and follows with the keyboard, on a small index.
 *
 * Sociable: the real next-intl provider, catalogs, `Link` and search run.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { HelpSearchIndex } from "@/lib/help/search";
import { renderWithIntl } from "@/test/render-with-intl";
import { HelpSearch } from "./HelpSearch";

const INDEX: HelpSearchIndex = {
  articles: [
    {
      card: {
        slug: "brackets-and-game-changers",
        area: "brackets",
        title: "Les brackets",
        summary: "À quoi sert un bracket.",
        language: "fr",
      },
      title: "bracket",
      headings: "",
      termIds: ["game-changer"],
    },
    {
      card: {
        slug: "import-a-deck",
        area: "import",
        title: "Import a deck",
        summary: "Bring a list.",
        language: "en",
      },
      title: "import deck",
      headings: "",
      termIds: [],
    },
  ],
  terms: [
    {
      term: {
        id: "game-changer",
        name: "Carte à impact (Game Changer)",
        definition: "Une carte qui peut bouleverser une partie.",
      },
      names: ["carte impact game changer", "gc"],
    },
  ],
};

async function search(query: string) {
  const user = userEvent.setup();
  renderWithIntl(<HelpSearch index={INDEX} />, { locale: "fr" });
  await user.type(
    screen.getByRole("searchbox", { name: "Chercher dans l’aide" }),
    query
  );
  return user;
}

const results = () =>
  within(screen.getByRole("list", { name: "Résultats" })).getAllByRole(
    "listitem"
  );

describe("the help search box", () => {
  it("says nothing and lists nothing until it is asked something", async () => {
    await search("l’");

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("shows a word with its definition, then the article that uses it, and announces how many", async () => {
    await search("gc");

    expect(screen.getByRole("status")).toHaveTextContent("2 résultats");
    const [word, article] = results();
    expect(word).toHaveTextContent("Glossaire");
    expect(word).toHaveTextContent(
      "Une carte qui peut bouleverser une partie."
    );
    expect(article).toHaveTextContent("À quoi sert un bracket.");
    expect(article).toHaveTextContent(
      /Mot de l’article\s: Carte à impact \(Game Changer\)/
    );
    expect(
      screen
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      ["Carte à impact (Game Changer)", "/fr/help/glossary#game-changer"],
      ["Les brackets", "/fr/help/brackets-and-game-changers"],
    ]);
  });

  it("marks an article in English only, and opens it in English", async () => {
    await search("import");

    expect(screen.getByRole("status")).toHaveTextContent("1 résultat");
    expect(screen.getByText("Disponible en anglais")).toBeVisible();
    const link = screen.getByRole("link", { name: "Import a deck" });
    expect(link).toHaveAttribute("lang", "en");
    expect(link.getAttribute("href")).toMatch(
      /^(?:\/en)?\/help\/import-a-deck$/
    );
  });

  it("says when nothing answers, and what to try", async () => {
    await search("tournoi");

    expect(screen.getByRole("status")).toHaveTextContent(
      "Aucun résultat. Essayez un seul mot, ou parcourez la liste ci-dessous."
    );
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("leads from the field to the first result with Tab", async () => {
    const user = await search("gc");
    await user.tab();

    expect(
      screen.getByRole("link", { name: "Carte à impact (Game Changer)" })
    ).toHaveFocus();
  });
});
