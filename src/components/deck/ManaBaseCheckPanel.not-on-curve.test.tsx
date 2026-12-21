/**
 * In the Mana base check, the player skips a driver that is not needed on curve: the next driver
 * is named, and the skipped card can count again (I-58 requirement 3.3).
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { buildManaBaseCheck } from "@/lib/deck/mana-base-check";
import { computeDeckStats } from "@/lib/deck/stats";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders, type TestLocale } from "@/test/render";

import { ManaBaseCheckPanel } from "./ManaBaseCheckPanel";

const WRATH_DRIVES =
  "White ({W}): 26 sources for {2}{W}{W} (Karsten 2022, 99-card column, entry 2CC), driven by Wrath of God.";
const SWORDS_DRIVES =
  "White ({W}): 19 sources for {W} (Karsten 2022, 99-card column, entry C), driven by Swords to Plowshares.";
const NOT_SAVED =
  "Your choice is not saved: it lasts until you leave this deck.";

/** Renders the check of a white deck: Wrath of God drives, Swords to Plowshares is next. */
function renderWhiteDeck(locale: TestLocale = "en") {
  const deck = aDeck({
    commander: aDeckCard({
      name: "Kozilek, Butcher of Truth",
      manaCost: "{10}",
      category: "commander",
    }),
    cards: [
      aDeckCard({
        id: "row-wrath",
        name: "Wrath of God",
        manaCost: "{2}{W}{W}",
      }),
      aDeckCard({
        id: "row-swords",
        name: "Swords to Plowshares",
        manaCost: "{W}",
      }),
    ],
  });
  const check = buildManaBaseCheck({
    deck,
    averageManaValue: computeDeckStats(deck).avgCmc,
  });
  renderWithProviders(<ManaBaseCheckPanel check={check} />, { locale });
  return userEvent.setup();
}

/** White's line in the list of colours, whatever it says. */
function whiteLine(): HTMLElement | null {
  return screen
    .getByText(/^White \(\{W\}\): (?!\d+ cards? by)/, { selector: "p" })
    .closest("li");
}

/** The button that skips the colour's driver. */
function skipButton(driver: string): HTMLElement {
  return screen.getByRole("button", {
    name: `Skip ${driver}: not needed on curve`,
  });
}

describe("ManaBaseCheckPanel: cards not needed on curve (I-58 requirement 3.3)", () => {
  it("names the next driver when the player skips the current one, and goes back when it counts again", async () => {
    const user = renderWhiteDeck();
    expect(screen.getByText(WRATH_DRIVES)).toBeInTheDocument();
    expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument();
    // There before the first choice, or a screen reader would miss its first words
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    await user.click(skipButton("Wrath of God"));

    expect(screen.getByText(SWORDS_DRIVES)).toBeInTheDocument();
    expect(screen.queryByText(WRATH_DRIVES)).not.toBeInTheDocument();
    expect(screen.getByText(NOT_SAVED)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Wrath of God no longer sets a target."
    );

    await user.click(
      screen.getByRole("button", { name: "Count Wrath of God again" })
    );

    expect(screen.getByText(WRATH_DRIVES)).toBeInTheDocument();
    expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Wrath of God can set a target again."
    );
  });

  it("marks the skipped card in the demand table", async () => {
    const user = renderWhiteDeck();

    await user.click(skipButton("Wrath of God"));

    expect(
      screen.getByText("Wrath of God · not needed on curve")
    ).toBeInTheDocument();
    expect(screen.getByText("Swords to Plowshares")).toBeInTheDocument();
  });

  it("says a colour has no target once every card that could set one is skipped", async () => {
    const user = renderWhiteDeck();

    await user.click(skipButton("Wrath of God"));
    await user.click(skipButton("Swords to Plowshares"));

    expect(
      screen.getByText(
        "White ({W}): no target. You skipped every card that could set one."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Skip / })
    ).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole("button", { name: /^Count / })
        .map((button) => button.textContent)
    ).toEqual(["Count Wrath of God again", "Count Swords to Plowshares again"]);
  });

  it("keeps the keyboard in the colour's line when the pressed button goes away", async () => {
    const user = renderWhiteDeck();

    await user.click(skipButton("Wrath of God"));
    // The same button, now for the next driver
    expect(skipButton("Swords to Plowshares")).toHaveFocus();

    await user.click(
      screen.getByRole("button", { name: "Count Wrath of God again" })
    );
    expect(whiteLine()).toHaveFocus();

    await user.click(skipButton("Wrath of God"));
    await user.click(skipButton("Swords to Plowshares"));
    expect(whiteLine()).toHaveFocus();
  });

  it("gives its buttons a target of at least 24 px (WCAG 2.2 SC 2.5.8)", async () => {
    const user = renderWhiteDeck();
    expect(skipButton("Wrath of God")).toHaveClass("min-h-6");

    await user.click(skipButton("Wrath of God"));

    expect(
      screen.getByRole("button", { name: "Count Wrath of God again" })
    ).toHaveClass("min-h-6");
  });

  it("works in French", async () => {
    const user = renderWhiteDeck("fr");

    await user.click(
      screen.getByRole("button", {
        name: "Écarter Wrath of God : pas nécessaire dans la courbe",
      })
    );

    expect(
      screen.getByRole("button", { name: "Compter à nouveau Wrath of God" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Votre choix n’est pas enregistré : il dure tant que vous ne quittez pas ce deck."
      )
    ).toBeInTheDocument();
  });
});
