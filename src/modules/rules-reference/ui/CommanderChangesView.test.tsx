import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/render";
import { CommanderChangesView } from "./CommanderChangesView";

/** The section of one announcement, found by its dated heading. */
function announcement(date: string) {
  return within(screen.getByRole("region", { name: date }));
}

describe("CommanderChangesView (I-48 slice 3)", () => {
  it("lists every announcement, the newest first", () => {
    renderWithProviders(<CommanderChangesView />);

    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent)
    ).toEqual([
      "December 14, 2026",
      "February 9, 2026",
      "October 21, 2025",
      "April 22, 2025",
      "February 11, 2025",
    ]);
  });

  it("links each announcement's heading to its own dated page (I-48 5.1)", () => {
    renderWithProviders(<CommanderChangesView />);

    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) =>
          within(heading).getByRole("link").getAttribute("href")
        )
    ).toEqual([
      "/rules/changes/2026-12-14",
      "/rules/changes/2026-02-09",
      "/rules/changes/2025-10-21",
      "/rules/changes/2025-04-22",
      "/rules/changes/2025-02-11",
    ]);
  });

  it("names what each announcement added and removed, list by list", () => {
    renderWithProviders(<CommanderChangesView />);
    const february = announcement("February 9, 2026");

    expect(
      february.getByRole("list", { name: "No longer banned (2)" })
    ).toHaveTextContent("BiorhythmLutri, the Spellchaser");
    expect(
      february.getByRole("list", { name: "Banned as a companion only (1)" })
    ).toHaveTextContent("Lutri, the Spellchaser");
    expect(
      february.getByRole("list", { name: "New Game Changers (2)" })
    ).toHaveTextContent("BiorhythmFarewell");
    expect(february.getAllByRole("list")).toHaveLength(3);
  });

  it("links each announcement to Wizards' article", () => {
    renderWithProviders(<CommanderChangesView />);

    expect(
      announcement("October 21, 2025").getByRole("link", {
        name: /Wizards' announcement/,
      })
    ).toHaveAttribute(
      "href",
      "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025"
    );
  });

  it("says how many cards each list held after the announcement", () => {
    renderWithProviders(<CommanderChangesView />);

    expect(
      announcement("April 22, 2025").getByText(
        "From that day: 61 Game Changers and 44 cards banned by name."
      )
    ).toBeInTheDocument();
  });

  it("speaks French to a French player", () => {
    renderWithProviders(<CommanderChangesView />, { locale: "fr" });

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Ce qui a changé en Commander",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "9 février 2026" })
    ).toBeInTheDocument();
  });
});
