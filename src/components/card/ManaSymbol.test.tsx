/**
 * The mana symbols on screen: which of Scryfall's files each one asks for, and
 * its text alternative.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ManaCostDisplay } from "./ManaSymbol";

describe("ManaCostDisplay", () => {
  // Tamiyo, Compleated Sage costs {2}{G}{G/U/P}{U}; CR 107.4f.
  it.each([
    ["{G/U/P}", "GUP.svg"],
    ["{U/P}", "UP.svg"],
    ["{2/W}", "2W.svg"],
  ])("draws %s with its own symbol", (cost, file) => {
    render(<ManaCostDisplay manaCost={cost} />);

    const symbol = screen.getByAltText(cost);
    expect(symbol.getAttribute("src")).toMatch(new RegExp(`/${file}$`));
  });
});
