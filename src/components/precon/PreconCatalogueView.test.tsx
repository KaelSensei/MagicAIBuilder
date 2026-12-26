/**
 * I-17 slice 1: the catalogue is read only. A stored version is shown with
 * its date and source, and an empty catalogue does not invent a list.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PreconCatalogueView } from "@/components/precon/PreconCatalogueView";
import type { PreconSummary } from "@/lib/precon/catalogue";
import { renderWithIntl } from "@/test/render-with-intl";

const ELDRAZI: PreconSummary = {
  id: "cmm-eldrazi",
  version: 1,
  setCode: "cmm",
  name: "Eldrazi Unbound",
  releaseDate: "2023-08-04",
  sourceUrl: "https://mtgjson.com/sets/cmm/",
  sourceReadAt: "2026-11-20",
  cardCount: 2,
  commanderPrintingId: "aaaaaaaa-0000-4000-8000-000000000001",
};

describe("PreconCatalogueView", () => {
  it("says the lists have not been loaded when the catalogue is empty", () => {
    renderWithIntl(<PreconCatalogueView precons={[]} />);

    expect(
      screen.getByRole("heading", { name: "Commander precons" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("No precon lists have been loaded yet.")
    ).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows a stored version and offers no way to edit it", () => {
    renderWithIntl(<PreconCatalogueView precons={[ELDRAZI]} />);

    expect(
      screen.getByRole("heading", { name: "Eldrazi Unbound" })
    ).toBeInTheDocument();
    expect(screen.getByText("Set CMM")).toBeInTheDocument();
    expect(screen.getByText("Released August 4, 2023")).toBeInTheDocument();
    expect(screen.getByText("Version 1")).toBeInTheDocument();
    expect(screen.getByText("2 cards")).toBeInTheDocument();
    expect(
      screen.getByText("Source read November 20, 2026")
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Source" })).toHaveAttribute(
      "href",
      "https://mtgjson.com/sets/cmm/"
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  });

  // I-40 requirement 2.3: MTGJSON is another site, so an installed app opens it outside its
  // window, where the player has an address bar and the catalogue keeps its place.
  it("opens a version's source outside the app window", () => {
    renderWithIntl(<PreconCatalogueView precons={[ELDRAZI]} />);

    const source = screen.getByRole("link", { name: "Source" });
    expect(source).toHaveAttribute("target", "_blank");
    expect(source).toHaveAttribute("rel", "noopener noreferrer");
  });

  // I-17 slice 2: the way to the deck's cards, from its name or from a link that says so.
  it("leads to the deck's own page and shows its commander, the first pictures at once", () => {
    const decks = ["one", "two", "three", "four"].map((id) => ({
      ...ELDRAZI,
      id,
    }));
    renderWithIntl(<PreconCatalogueView precons={decks} />);

    expect(
      screen
        .getAllByRole("link", { name: "See the full list: Eldrazi Unbound" })
        .map((link) => link.getAttribute("href"))
    ).toEqual(decks.map(({ id }) => `/precons/${id}`));
    const pictures = screen.getAllByRole("img", {
      name: "The commander of Eldrazi Unbound",
    });
    expect(pictures[0]).toHaveAttribute(
      "src",
      expect.stringContaining(ELDRAZI.commanderPrintingId ?? "")
    );
    expect(pictures[0]).toHaveAttribute("width");
    expect(pictures.map((picture) => picture.getAttribute("loading"))).toEqual([
      "eager",
      "eager",
      "lazy",
      "lazy",
    ]);
  });

  // I-106 requirement 3.1: the way in to the comparison, once a line has two decks.
  it("links a deck to the comparison of its line when the line has another deck", () => {
    const sibling = { ...ELDRAZI, id: "cmm-slivers", name: "Sliver Swarm" };
    const alone = { ...ELDRAZI, id: "pip-hail", setCode: "pip" };
    renderWithIntl(<PreconCatalogueView precons={[ELDRAZI, sibling, alone]} />);

    const links = screen.getAllByRole("link", {
      name: "Compare with the other decks of this line",
    });
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/precons/lines/cmm",
      "/precons/lines/cmm",
    ]);
  });

  it("does not take a corrected list for another deck of the line", () => {
    renderWithIntl(
      <PreconCatalogueView precons={[ELDRAZI, { ...ELDRAZI, version: 2 }]} />
    );

    expect(
      screen.queryByRole("link", {
        name: "Compare with the other decks of this line",
      })
    ).not.toBeInTheDocument();
  });

  it("uses the French catalogue", () => {
    renderWithIntl(<PreconCatalogueView precons={[]} />, { locale: "fr" });

    expect(
      screen.getByRole("heading", { name: "Precons Commander" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Aucune liste de precon n'a encore été chargée.")
    ).toBeInTheDocument();
  });

  it("writes the days of a stored version in French", () => {
    renderWithIntl(<PreconCatalogueView precons={[ELDRAZI]} />, {
      locale: "fr",
    });

    expect(screen.getByText("Sortie le 4 août 2023")).toBeInTheDocument();
    expect(
      screen.getByText("Source lue le 20 novembre 2026")
    ).toBeInTheDocument();
  });
});
