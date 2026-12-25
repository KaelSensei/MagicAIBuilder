import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { COMMANDER_ANNOUNCEMENTS } from "@/modules/format-rules";
import { renderWithProviders } from "@/test/render";
import { CommanderAnnouncementView } from "./CommanderAnnouncementView";

/** The announcement of 9 February 2026, the one these tests open. */
function february2026() {
  const announcement = COMMANDER_ANNOUNCEMENTS.find(
    ({ date }) => date === "2026-02-09"
  );
  if (announcement === undefined) throw new Error("fixture missing");
  return announcement;
}

describe("CommanderAnnouncementView (I-48 requirement 5.1)", () => {
  it("is titled with the announcement's day", () => {
    renderWithProviders(
      <CommanderAnnouncementView announcement={february2026()} />
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "February 9, 2026" })
    ).toBeInTheDocument();
  });

  it("lists the cards the announcement moved, list by list", () => {
    renderWithProviders(
      <CommanderAnnouncementView announcement={february2026()} />
    );

    expect(
      screen.getByRole("list", { name: "No longer banned (2)" })
    ).toHaveTextContent("BiorhythmLutri, the Spellchaser");
    expect(
      screen.getByRole("list", { name: "New Game Changers (2)" })
    ).toHaveTextContent("BiorhythmFarewell");
  });

  it("links to Wizards' announcement and back to every announcement", () => {
    renderWithProviders(
      <CommanderAnnouncementView announcement={february2026()} />
    );

    expect(
      screen.getByRole("link", { name: /Wizards' announcement/ })
    ).toHaveAttribute("href", february2026().url);
    expect(
      screen.getByRole("link", { name: "Every announcement" })
    ).toHaveAttribute("href", "/rules/changes");
  });

  it("writes the day in French for a French player", () => {
    renderWithProviders(
      <CommanderAnnouncementView announcement={february2026()} />,
      { locale: "fr" }
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "9 février 2026" })
    ).toBeInTheDocument();
  });

  it("gives the link back and Wizards' link 44 px on touch (I-117 6.1)", () => {
    renderWithProviders(
      <CommanderAnnouncementView announcement={february2026()} />
    );

    for (const name of ["Every announcement", /Wizards' announcement/]) {
      expect(screen.getByRole("link", { name })).toHaveClass(
        "[@media(pointer:coarse)]:min-h-11"
      );
    }
  });
});
