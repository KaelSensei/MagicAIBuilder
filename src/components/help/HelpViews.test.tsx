/**
 * The help centre as a reader meets it (I-64 requirements 3.2, 3.3 and 8.3):
 * the index by area, and an article with its steps, its links and its sources.
 *
 * Sociable: the real next-intl provider, catalogs and `Link` render, so an
 * address carries the locale a reader follows.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { ArticleCard, LocalizedArticle } from "@/lib/help/article";
import type { HelpSearchIndex } from "@/lib/help/search";
import { AppRouter } from "@/test/app-router";
import { renderWithIntl } from "@/test/render-with-intl";
import { HelpArticleElsewhere, HelpArticleView } from "./HelpArticleView";
import { HelpIndexView } from "./HelpIndexView";

const SHARE: ArticleCard = {
  slug: "share-a-deck",
  area: "sharing",
  title: "Partager un deck",
  summary: "Envoyez un lien.",
  language: "fr",
};

const IMPORT_IN_ENGLISH: ArticleCard = {
  slug: "import-a-deck",
  area: "import",
  title: "Import a deck",
  summary: "Bring a list.",
  language: "en",
};

const INDEX: HelpSearchIndex = {
  articles: [
    { card: SHARE, title: "partager deck", headings: "", termIds: [] },
  ],
  terms: [],
};

const ARTICLE: LocalizedArticle = {
  title: "Partager un deck",
  summary: "Envoyez un lien.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "send-a-link",
      title: "Envoyer un lien",
      blocks: [
        {
          kind: "steps",
          items: [
            [
              { kind: "text", text: "Appuyez sur " },
              { kind: "label", text: "Partager" },
            ],
            [{ kind: "link", text: "Nos méthodes", path: "/methods" }],
          ],
        },
        { kind: "list", items: [[{ kind: "text", text: "Un point" }]] },
        {
          kind: "entries",
          entries: [
            { name: "Archidekt", text: [{ kind: "text", text: "Collez." }] },
          ],
        },
        { kind: "sample", lines: "1 Sol Ring\n1 Forest" },
      ],
    },
  ],
  terms: [{ id: "bracket", name: "Bracket" }],
  links: [{ kind: "rule", rule: "903.4" }],
};

describe("the help index", () => {
  it("groups the articles by area, then leads to the glossary and the methods", () => {
    renderWithIntl(
      <AppRouter path="/fr/help">
        <HelpIndexView cards={[SHARE]} searchIndex={INDEX} />
      </AppRouter>,
      { locale: "fr" }
    );

    expect(
      screen.getAllByRole("heading").map((heading) => heading.textContent)
    ).toEqual(["Aide", "Partager", "Mots et chiffres"]);
    expect(
      screen
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      ["Partager un deck", "/fr/help/share-a-deck"],
      ["Glossaire", "/fr/help/glossary"],
      ["Nos méthodes", "/fr/methods"],
      [
        "Toujours un souci ? Signaler un problème",
        "/fr/report-problem?page=%2Fhelp",
      ],
    ]);
  });

  it("keeps the whole list under the search and its results", async () => {
    renderWithIntl(<HelpIndexView cards={[SHARE]} searchIndex={INDEX} />, {
      locale: "fr",
    });
    await userEvent.type(screen.getByRole("searchbox"), "partager");

    const results = screen.getByRole("list", { name: "Résultats" });
    const area = screen.getByRole("region", { name: "Partager" });
    expect(within(area).getByRole("link")).toHaveTextContent(
      "Partager un deck"
    );
    expect(
      results.compareDocumentPosition(area) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("marks an article in English only, and opens it in English", () => {
    renderWithIntl(
      <HelpIndexView cards={[SHARE, IMPORT_IN_ENGLISH]} searchIndex={INDEX} />,
      {
        locale: "fr",
      }
    );

    const importing = within(
      screen.getByRole("region", { name: "Importer et exporter" })
    );
    const link = importing.getByRole("link", { name: "Import a deck" });
    expect(link).toHaveAttribute("lang", "en");
    expect(link).toHaveAttribute("hreflang", "en");
    expect(link.getAttribute("href")).toMatch(
      /^(?:\/en)?\/help\/import-a-deck$/
    );
    expect(importing.getByText("Disponible en anglais")).toBeVisible();
    const sharing = within(screen.getByRole("region", { name: "Partager" }));
    expect(sharing.queryByText("Disponible en anglais")).toBeNull();
  });
});

describe("a reader whom the help does not answer (I-64 requirement 7.1)", () => {
  it.each([
    [
      "an article",
      <HelpArticleView key="article" article={ARTICLE} related={[SHARE]} />,
    ],
    [
      "an article in English only",
      <HelpArticleElsewhere key="else" slug="share-a-deck" language="en" />,
    ],
  ])("ends %s with the report form, which knows the article", (_what, view) => {
    renderWithIntl(<AppRouter path="/fr/help/share-a-deck">{view}</AppRouter>, {
      locale: "fr",
    });

    const last = screen.getAllByRole("link").at(-1);
    expect(last).toHaveAccessibleName(
      /^Toujours un souci.*Signaler un problème$/
    );
    expect(last).toHaveAttribute(
      "href",
      "/fr/report-problem?page=%2Fhelp%2F%5Bslug%5D&article=share-a-deck"
    );
    expect(last).toHaveClass("[@media(pointer:coarse)]:min-h-11");
  });
});

describe("an article", () => {
  function renderArticle(article: LocalizedArticle = ARTICLE): void {
    renderWithIntl(<HelpArticleView article={article} related={[SHARE]} />, {
      locale: "fr",
    });
  }

  it("puts its headings in order, each section at its anchor", () => {
    renderArticle();

    expect(
      screen
        .getAllByRole("heading")
        .map((heading) => [heading.tagName, heading.textContent])
    ).toEqual([
      ["H1", "Partager un deck"],
      ["H2", "Envoyer un lien"],
      ["H2", "Les mots de cet article"],
      ["H2", "Sources"],
      ["H2", "À lire ensuite"],
    ]);
    expect(
      screen.getByRole("region", { name: "Envoyer un lien" })
    ).toHaveAttribute("id", "send-a-link");
  });

  it("shows its steps in order, its controls, its entries and its sample", () => {
    renderArticle();

    const section = within(
      screen.getByRole("region", { name: "Envoyer un lien" })
    );
    const [steps] = section.getAllByRole("list");
    expect(steps?.tagName).toBe("OL");
    expect(section.getByText("Partager").tagName).toBe("STRONG");
    expect(section.getByRole("link", { name: "Nos méthodes" })).toHaveAttribute(
      "href",
      "/fr/methods"
    );
    expect(section.getByText("Archidekt").tagName).toBe("DT");
    expect(section.getByText(/1 Sol Ring/).textContent).toBe(
      "1 Sol Ring\n1 Forest"
    );
  });

  it("leads to its words, its sources, the next article and the index", () => {
    renderArticle();

    const address = (name: string) =>
      screen.getByRole("link", { name }).getAttribute("href");
    expect(address("Bracket")).toBe("/fr/help/glossary#bracket");
    expect(address("Règle 903.4")).toContain("/fr/rules/comprehensive");
    expect(address("Partager un deck")).toBe("/fr/help/share-a-deck");
    expect(address("Toute l’aide")).toBe("/fr/help");
  });

  it("says which day it was compared with the site", () => {
    renderArticle();

    expect(
      screen.getByText("Comparé avec le site le 27 décembre 2026")
    ).toBeVisible();
  });

  it("leaves out the parts it has nothing for", () => {
    renderArticle({ ...ARTICLE, terms: [], links: [] });

    expect(
      screen.queryByRole("heading", { name: "Les mots de cet article" })
    ).toBeNull();
    expect(screen.queryByRole("heading", { name: "Sources" })).toBeNull();
  });
});

describe("an article the reader's language does not have", () => {
  it("says so, and leads to the English one", () => {
    renderWithIntl(<HelpArticleElsewhere slug="share-a-deck" language="en" />, {
      locale: "fr",
    });

    expect(
      screen.getByRole("heading", {
        name: "Cet article n’existe qu’en anglais",
      })
    ).toBeVisible();
    const link = screen.getByRole("link", { name: "Le lire en anglais" });
    expect(link).toHaveAttribute("hreflang", "en");
    expect(link.getAttribute("href")).toMatch(
      /^(?:\/en)?\/help\/share-a-deck$/
    );
  });
});
