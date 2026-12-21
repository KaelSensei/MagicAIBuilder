/**
 * A search result's row in list view. Its add icon is revealed on hover only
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
  it("shows the add icon on a touch screen and hides it until hover or focus only where the device can hover", () => {
    renderWithProviders(
      <CardSearchListItem card={aScryfallCard({ name: "Sol Ring" })} />
    );

    const icon = screen.getByRole("button").querySelector("svg.lucide-plus");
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
