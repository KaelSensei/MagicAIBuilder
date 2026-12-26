/**
 * The glossary at `/help/glossary` (I-64 requirement 2.7): every term at its
 * own anchor, its sources, and a filter.
 *
 * Sociable: the real next-intl provider and `Link` render, so a source's
 * address carries the locale a reader follows.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { LocalizedTerm } from "@/lib/glossary/term";
import { renderWithIntl } from "@/test/render-with-intl";
import { GlossaryView } from "./GlossaryView";

const TERMS: readonly LocalizedTerm[] = [
  {
    id: "color-identity",
    name: "Identité couleur",
    aliases: ["identité de couleur", "color identity"],
    definition: "Les couleurs d’une carte.",
    basis: "official",
    links: [
      { kind: "rule", rule: "903.4" },
      { kind: "page", path: "/rules/game-changers", label: "Voir les listes" },
      { kind: "web", url: "https://edhrec.com/faq", label: "EDHREC" },
    ],
  },
  {
    id: "owned",
    name: "Possédée",
    aliases: [],
    definition: "Un exemplaire à vous.",
    basis: "product",
    links: [],
  },
];

function renderFrench() {
  renderWithIntl(<GlossaryView terms={TERMS} />, { locale: "fr" });
}

function shownTerms(): readonly (string | null)[] {
  return screen
    .queryAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
}

describe("the glossary page", () => {
  it("has one title, and each word at its own anchor", () => {
    renderFrench();

    expect(
      screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)
    ).toEqual(["Glossaire"]);
    expect(shownTerms()).toEqual(["Identité couleur", "Possédée"]);
    expect(screen.getByRole("region", { name: "Possédée" })).toHaveAttribute(
      "id",
      "owned"
    );
  });

  it("says whose definition it is, and the word's other names", () => {
    renderFrench();
    const identity = screen.getByRole("region", { name: "Identité couleur" });
    const owned = screen.getByRole("region", { name: "Possédée" });

    expect(identity).toHaveTextContent("Définition officielle");
    expect(identity).toHaveTextContent(
      "Aussi : identité de couleur, color identity"
    );
    expect(owned).toHaveTextContent("Notre définition");
    expect(owned).not.toHaveTextContent("Aussi");
  });

  it("leads to the rule on this site, to its pages, and to other sites apart", () => {
    renderFrench();
    const sources = within(
      screen.getByRole("list", { name: "Sources pour Identité couleur" })
    );

    expect(sources.getByRole("link", { name: "Règle 903.4" })).toHaveAttribute(
      "href",
      "/fr/rules/comprehensive?rule=903.4#rule-903-4"
    );
    expect(
      sources.getByRole("link", { name: "Voir les listes" })
    ).toHaveAttribute("href", "/fr/rules/game-changers");
    expect(sources.getByRole("link", { name: "EDHREC" })).toHaveAttribute(
      "target",
      "_blank"
    );
    expect(
      screen.queryByRole("list", { name: "Sources pour Possédée" })
    ).not.toBeInTheDocument();
  });

  it("keeps the words that match what the reader types, accents or not, and counts them", async () => {
    renderFrench();
    const filter = screen.getByRole("searchbox", { name: "Chercher un mot" });
    expect(screen.getByRole("status")).toHaveTextContent("2 mots");

    await userEvent.type(filter, "possedee");

    expect(shownTerms()).toEqual(["Possédée"]);
    expect(screen.getByRole("status")).toHaveTextContent("1 mot");

    await userEvent.clear(filter);
    expect(shownTerms()).toEqual(["Identité couleur", "Possédée"]);
  });

  it("says so when no word matches", async () => {
    renderFrench();

    await userEvent.type(screen.getByRole("searchbox"), "zzz");

    expect(shownTerms()).toEqual([]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Aucun mot ne correspond."
    );
  });
});
