/**
 * The methods page at `/methods` (I-34 requirement 6): every figure at its own
 * anchor with what it counts and does not say, the versions and the citation.
 *
 * Sociable: the real next-intl provider and `Link` render, so a source's
 * address carries the locale a reader follows.
 */
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { LocalizedMethods } from "@/lib/methods/method";
import { renderWithIntl } from "@/test/render-with-intl";
import { MethodsView } from "./MethodsView";

const CONTENT: LocalizedMethods = {
  methods: [
    {
      id: "draw-odds",
      name: "Probabilités de pioche",
      evidence: "computed",
      shownIn: "Sur un deck.",
      definition: "La probabilité exacte.",
      counted: "Les pioches qui conviennent.",
      outOf: "Toutes les pioches.",
      threshold: "Rien sans bibliothèque.",
      limits: ["Sans mulligan.", "Sans pioche en plus."],
      links: [
        { kind: "rule", rule: "103.5" },
        { kind: "page", path: "/help/glossary#bracket", label: "Glossaire" },
      ],
    },
    {
      id: "deck-price",
      name: "Prix du deck",
      evidence: "data",
      shownIn: "Dans les statistiques.",
      definition: "La somme des prix.",
      counted: "Chaque carte.",
      outOf: null,
      threshold: "Rien sans prix.",
      limits: ["Une indication."],
      links: [],
    },
  ],
  evidence: [
    { label: "computed", meaning: "nous l’établissons." },
    { label: "data", meaning: "quelqu’un l’a mesuré." },
  ],
  corpus: {
    paragraphs: ["Aucune statistique."],
    suppliers: [
      { name: "Scryfall", url: "https://scryfall.com", supplies: "les prix" },
    ],
  },
  versions: [
    { version: 2, date: "2027-01-02", changes: "Une méthode de plus." },
    { version: 1, date: "2026-12-26", changes: "Première version." },
  ],
};

function renderFrench() {
  renderWithIntl(
    <MethodsView content={CONTENT} url="https://site.test/fr/methods" />,
    { locale: "fr" }
  );
}

describe("the methods page", () => {
  it("lists what it holds, each entry leading to a section of the page", () => {
    renderFrench();

    const links = within(
      screen.getByRole("navigation", { name: "Sur cette page" })
    ).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent)
    );
    for (const link of links) {
      expect(
        screen.getByRole("region", { name: link.textContent ?? "" })
      ).toHaveAttribute("id", link.getAttribute("href")?.slice(1));
    }
  });

  it("says of a share what is counted, out of what, and what it does not say", () => {
    renderFrench();

    const odds = within(
      screen.getByRole("region", { name: "Probabilités de pioche" })
    );
    expect(odds.getByText("Calculé")).toBeVisible();
    expect(odds.getAllByRole("term").map((term) => term.textContent)).toEqual([
      "Ce qui est compté",
      "Sur un total de",
      "Quand il n’y a pas de chiffre",
      "Ce que le chiffre ne dit pas",
      "Où le voir",
    ]);
    expect(odds.getByText("Toutes les pioches.")).toBeVisible();
    expect(odds.getByText("Sans pioche en plus.")).toBeVisible();
  });

  it("gives no denominator to a figure that is no share", () => {
    renderFrench();

    const price = within(screen.getByRole("region", { name: "Prix du deck" }));
    expect(price.getByText("Données")).toBeVisible();
    expect(price.queryByText("Sur un total de")).not.toBeInTheDocument();
    expect(
      price.queryByRole("list", { name: "Sources pour Prix du deck" })
    ).not.toBeInTheDocument();
  });

  it("links the sources in the reader's language", () => {
    renderFrench();

    const sources = within(
      screen.getByRole("list", { name: "Sources pour Probabilités de pioche" })
    );
    expect(sources.getByRole("link", { name: "Glossaire" })).toHaveAttribute(
      "href",
      "/fr/help/glossary#bracket"
    );
    expect(sources.getByRole("link", { name: /103\.5/ })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/fr\/rules\//)
    );
  });

  it("names who supplies the data, with a link", () => {
    renderFrench();

    const corpus = within(
      screen.getByRole("region", { name: "D’où viennent les données" })
    );
    expect(corpus.getByText("Aucune statistique.")).toBeVisible();
    expect(corpus.getByRole("link", { name: /Scryfall/ })).toHaveAttribute(
      "href",
      "https://scryfall.com"
    );
  });

  it("dates every version, and cites the one in force with the address", () => {
    renderFrench();

    const versions = within(
      screen.getByRole("region", { name: "Versions de cette page" })
    );
    expect(versions.getByText("Version 2, 2 janvier 2027")).toBeVisible();
    expect(versions.getByText("Version 1, 26 décembre 2026")).toBeVisible();
    // Read whole: Testing Library folds the no-break spaces of its own query.
    expect(
      screen.getByRole("region", { name: "Comment citer cette page" })
    ).toHaveTextContent(
      "MagicAIBuilder, « Comment nos chiffres sont calculés », version 2, 2 janvier 2027, https://site.test/fr/methods"
    );
  });
});
