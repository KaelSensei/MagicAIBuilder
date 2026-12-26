/**
 * The landing's account of the product: one real deck on a sheet, then what
 * else a player does here, each with a link to the page that does it.
 *
 * Sociable: the real catalogs, the real next-intl `Link` and the real deck
 * sheet render.
 */
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { Capabilities } from "./Capabilities";

describe("Capabilities", () => {
  it("presents the confirmed Commander journeys, the deck itself first", () => {
    renderWithIntl(<Capabilities />);

    const section = screen.getByRole("region", {
      name: "See the whole deck at once.",
    });
    const headings = within(section)
      .getAllByRole("heading")
      .map((heading) => heading.textContent);

    expect(headings.at(0)).toBe("See the whole deck at once.");
    expect(headings.slice(-3)).toEqual([
      "Goldfish before game night",
      "Know what you own",
      "Share the work",
    ]);
  });

  it("leads each journey to a page that works signed out, or says it takes an account", () => {
    renderWithIntl(<Capabilities />);

    expect(
      screen
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      ["Open the guest builder", "/builder/guest"],
      ["Open your collection, with an account", "/collection"],
      ["Browse the official precons", "/precons"],
      ["Browse Game Changers", "/rules/game-changers"],
      ["Read comprehensive rules", "/rules/comprehensive"],
    ]);
  });

  it("claims nothing the app does not do", () => {
    renderWithIntl(<Capabilities />);

    expect(screen.queryByText(/Gemini/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/98%/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/co-pilot/i)).not.toBeInTheDocument();
  });

  it("shows the commander whole, and each group with the number of cards under it", () => {
    renderWithIntl(<Capabilities />);

    expect(
      screen.getByRole("img", { name: "Atraxa, Grand Unifier" })
    ).toBeInTheDocument();
    const lands = screen.getByRole("heading", { name: /^Lands/ });
    expect(lands).toHaveTextContent("Lands38");
    expect(screen.getByText("Forest")).toHaveTextContent("5 Forest");
  });

  it("draws the curve from one mana up, each bar under its count, with the average", () => {
    renderWithIntl(<Capabilities />);

    const curve = screen.getByRole("figure");

    expect(curve).toHaveTextContent("Mana curve");
    expect(curve).toHaveTextContent("2.48 average");
    expect(
      within(curve)
        .getAllByRole("listitem")
        .map((step) => step.textContent)
    ).toEqual(["141", "212", "153", "74", "25", "26"]);
  });
});
