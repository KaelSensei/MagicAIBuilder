/** The Game Changers sorted by Wizards' categories (#2127). */
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/render";
import { GameChangerCategories } from "./GameChangerCategories";

describe("GameChangerCategories", () => {
  it("lists each category with its cards, and dates the list with a link to Wizards' article", () => {
    renderWithProviders(<GameChangerCategories />);
    const section = within(
      screen.getByRole("region", { name: "Game Changers by category" })
    );

    expect(
      section.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)
    ).toEqual([
      "Disruption (17)",
      "Tutors (15)",
      "Resource advantage (11)",
      "Permanent fast mana (12)",
      "Combo pieces (4)",
    ]);
    const combos = within(section.getByRole("list", { name: /^Combo pieces/ }));
    expect(
      combos.getAllByRole("listitem").map((item) => item.textContent)
    ).toEqual([
      "Ad Nauseam",
      "Displacer Kitten",
      "Thassa's Oracle",
      "Underworld Breach",
    ]);
    expect(
      section.getByRole("link", {
        name: "Wizards' announcement of December 14, 2026",
      })
    ).toHaveAttribute(
      "href",
      expect.stringContaining("commander-brackets-beta-update-december-14-2026")
    );
  });

  it("reads in French", () => {
    renderWithProviders(<GameChangerCategories />, { locale: "fr" });

    expect(
      screen.getByRole("heading", { name: "Mana rapide permanent (12)" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "Annonce de Wizards du 14 décembre 2026",
      })
    ).toBeInTheDocument();
  });
});
