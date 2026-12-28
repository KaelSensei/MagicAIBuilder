import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/render";
import { TournamentDeckRow } from "./TournamentDeckRow";
import type { TournamentDeck } from "@/modules/meta-insights/domain/types";

const deck: TournamentDeck = {
  name: "Atraxa 7ccm",
  player: "Roméo Vincent",
  event: "Open Qualifier DC @ Pisany (France)",
  date: "2024-05-05",
  placement: "8",
  format: "Duel Commander",
  eventLevel: 2,
  url: "https://www.mtgtop8.com/event?e=55289&d=611376&f=EDH",
  source: "mtgtop8",
};

describe("TournamentDeckRow", () => {
  it("shows the placement, the event context and the source format", () => {
    renderWithIntl(<TournamentDeckRow deck={deck} />);
    expect(screen.getByText("#8")).toBeInTheDocument();
    expect(screen.getByText("Atraxa 7ccm")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Roméo Vincent · Open Qualifier DC @ Pisany (France) · 2024-05-05"
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Duel Commander")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", deck.url);
  });

  it("omits the placement badge and format line when the source has none", () => {
    renderWithIntl(
      <TournamentDeckRow
        deck={{ name: "Deck", url: "https://x", source: "mtgdecks" }}
      />
    );
    expect(screen.queryByText(/^#/)).not.toBeInTheDocument();
    expect(screen.queryByText("Duel Commander")).not.toBeInTheDocument();
  });
});

describe("TournamentDeckRow event level", () => {
  it("shows one star per level of the event, and says them in words", () => {
    renderWithIntl(<TournamentDeckRow deck={deck} />);

    expect(screen.getByText("★★")).toBeInTheDocument();
    expect(
      screen.getByText("Event level on MTGTop8: 2 stars")
    ).toBeInTheDocument();
  });

  it("shows no star for an event the source does not rate", () => {
    renderWithIntl(
      <TournamentDeckRow deck={{ ...deck, eventLevel: undefined }} />
    );

    expect(screen.queryByText(/★/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Event level/)).not.toBeInTheDocument();
  });

  it("says the level in French", () => {
    renderWithIntl(<TournamentDeckRow deck={{ ...deck, eventLevel: 1 }} />, {
      locale: "fr",
    });

    expect(
      screen.getByText("Niveau de l’événement sur MTGTop8 : 1 étoile")
    ).toBeInTheDocument();
  });
});

describe("TournamentDeckRow on touch and keyboard", () => {
  it("shows the external-link icon on a touch screen and hides it until hover or focus only where the device can hover", () => {
    renderWithIntl(<TournamentDeckRow deck={deck} />);

    const icon = screen.getByRole("link").querySelector("svg");
    expect(icon).not.toBeNull();
    expect(icon).not.toHaveClass("opacity-0");
    expect(icon).toHaveClass(
      "[@media(hover:hover)]:opacity-0",
      "[@media(hover:hover)]:group-hover:opacity-100",
      "[@media(hover:hover)]:group-focus-visible:opacity-100"
    );
  });
});
