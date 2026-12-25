/**
 * I-17 slice 1: the catalogue is read only. A stored version is shown with
 * its date and source, and an empty catalogue does not invent a list.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PreconCatalogueView } from "@/components/precon/PreconCatalogueView";
import type { PreconVersion } from "@/lib/precon/catalogue";
import { renderWithIntl } from "@/test/render-with-intl";

const ELDRAZI: PreconVersion = {
  id: "cmm-eldrazi",
  version: 1,
  setCode: "cmm",
  name: "Eldrazi Unbound",
  commanderOracleId: "zhulodok-oracle",
  releaseDate: "2023-08-04",
  sourceUrl: "https://mtgjson.com/sets/cmm/",
  sourceReadAt: "2026-11-20",
  cards: [
    { scryfallId: "commander-printing", quantity: 1, zone: "commander" },
    { scryfallId: "sol-ring", quantity: 1, zone: "main" },
  ],
};

describe("PreconCatalogueView", () => {
  it("says the lists have not been loaded when the catalogue is empty", () => {
    renderWithIntl(<PreconCatalogueView catalogue={[]} />);

    expect(
      screen.getByRole("heading", { name: "Commander precons" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("No precon lists have been loaded yet.")
    ).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows a stored version and offers no way to edit it", () => {
    renderWithIntl(<PreconCatalogueView catalogue={[ELDRAZI]} />);

    expect(
      screen.getByRole("heading", { name: "Eldrazi Unbound" })
    ).toBeInTheDocument();
    expect(screen.getByText("Set cmm")).toBeInTheDocument();
    expect(screen.getByText("Released 2023-08-04")).toBeInTheDocument();
    expect(screen.getByText("Version 1")).toBeInTheDocument();
    expect(screen.getByText("2 cards")).toBeInTheDocument();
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
    renderWithIntl(<PreconCatalogueView catalogue={[ELDRAZI]} />);

    const source = screen.getByRole("link", { name: "Source" });
    expect(source).toHaveAttribute("target", "_blank");
    expect(source).toHaveAttribute("rel", "noopener noreferrer");
  });

  // I-106 requirement 3.1: the way in to the comparison, once a line has two decks.
  it("links a deck to the comparison of its line when the line has another deck", () => {
    const sibling = { ...ELDRAZI, id: "cmm-slivers", name: "Sliver Swarm" };
    const alone = { ...ELDRAZI, id: "pip-hail", setCode: "pip" };
    renderWithIntl(
      <PreconCatalogueView catalogue={[ELDRAZI, sibling, alone]} />
    );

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
      <PreconCatalogueView catalogue={[ELDRAZI, { ...ELDRAZI, version: 2 }]} />
    );

    expect(
      screen.queryByRole("link", {
        name: "Compare with the other decks of this line",
      })
    ).not.toBeInTheDocument();
  });

  it("uses the French catalogue", () => {
    renderWithIntl(<PreconCatalogueView catalogue={[]} />, { locale: "fr" });

    expect(
      screen.getByRole("heading", { name: "Precons Commander" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Aucune liste de precon n'a encore été chargée.")
    ).toBeInTheDocument();
  });
});
