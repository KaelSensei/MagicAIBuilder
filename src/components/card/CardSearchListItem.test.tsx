/**
 * A search result's row in list view. Its arrow is revealed on hover only
 * where the device can hover; a touch user sees it at once, and a keyboard
 * user sees it when the row has focus (I-117 requirement 6.2).
 *
 * Sociable: the real row, rendered with the app's providers.
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CardSearchListItem } from "./CardSearchListItem";
import { renderWithProviders } from "@/test/render";
import { aScryfallCard } from "@/test/builders/scryfall";

describe("CardSearchListItem", () => {
  it("says that a press opens the printings, or fills the place searched for", () => {
    const { rerender } = renderWithProviders(
      <CardSearchListItem card={aScryfallCard({ name: "Sol Ring" })} />
    );
    expect(screen.getByRole("button")).toHaveAccessibleDescription(
      "Choose a printing of Sol Ring"
    );

    rerender(
      <CardSearchListItem
        card={aScryfallCard({ name: "Sol Ring" })}
        press="commander"
      />
    );
    expect(screen.getByRole("button")).toHaveAccessibleDescription(
      "Choose Sol Ring as commander"
    );
  });

  it("shows the row's arrow on a touch screen and hides it until hover or focus only where the device can hover", () => {
    renderWithProviders(
      <CardSearchListItem card={aScryfallCard({ name: "Sol Ring" })} />
    );

    const icon = screen
      .getByRole("button")
      .querySelector("svg.lucide-chevron-right");
    expect(icon).not.toBeNull();
    expect(icon).not.toHaveClass("opacity-0");
    expect(icon).toHaveClass(
      "[@media(hover:hover)]:opacity-0",
      "[@media(hover:hover)]:group-hover:opacity-100",
      "[@media(hover:hover)]:group-focus-visible:opacity-100"
    );
  });

  it("lets a keyboard user reach the row", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <CardSearchListItem card={aScryfallCard({ name: "Sol Ring" })} />
    );

    await user.tab();

    expect(screen.getByRole("button")).toHaveFocus();
  });
});
