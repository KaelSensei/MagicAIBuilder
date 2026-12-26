import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CardImage } from "./CardImage";

// Deck cards saved before Scryfall's 2026-10-14 WebP change store its JPEG URLs.
describe("CardImage", () => {
  it("shows a card stored with Scryfall's JPEG from the WebP grid", () => {
    render(
      <CardImage
        name="Sol Ring"
        imageUri="https://cards.scryfall.io/normal/front/f/c/fc817e07-c1f3-469f-9cf7-0945dea7400f.jpg?1793021181"
      />
    );

    expect(screen.getByAltText("Sol Ring")).toHaveAttribute(
      "src",
      "https://cards.scryfall.io/grid/front/f/c/fc817e07-c1f3-469f-9cf7-0945dea7400f.webp?1793021181"
    );
  });

  // I-71 slice 7: the name under the pointer does not wait for the animation library.
  it("shows the card's name while the pointer is on it", async () => {
    const user = userEvent.setup();
    render(<CardImage name="Sol Ring" imageUri="/sol-ring.webp" showOverlay />);
    const overlay = () =>
      screen.getByText("Sol Ring").closest("[class*=opacity-]");
    expect(overlay()).toHaveClass("opacity-0");

    await user.hover(screen.getByAltText("Sol Ring"));
    expect(overlay()).toHaveClass("opacity-100");

    await user.unhover(screen.getByAltText("Sol Ring"));
    expect(overlay()).toHaveClass("opacity-0");
  });

  // First visit, defects 16 and 24: a press opens the printings, and on a phone
  // the mark, drawn after a tap, covered the "..." of a search result.
  it("promises no add under the pointer: a press does not add the card", async () => {
    const user = userEvent.setup();
    render(
      <CardImage
        name="Sol Ring"
        imageUri="/sol-ring.webp"
        showOverlay
        onClick={() => undefined}
        actionName={(name) => `Choose a printing of ${name}`}
      />
    );

    await user.hover(screen.getByAltText("Sol Ring"));

    expect(screen.queryByText("+")).toBeNull();
  });
});
