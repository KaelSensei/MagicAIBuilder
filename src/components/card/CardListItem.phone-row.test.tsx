/**
 * The deck card row on a phone: its secondary actions wait behind one button,
 * so the card's name keeps the row's width.
 *
 * jsdom lays nothing out, so this suite covers the button and what it says it
 * controls. The widths, the 44 px targets and the hidden panel are measured in
 * real browsers by `e2e/phone/builder-list.spec.ts`.
 */
import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { aDeckCard } from "@/test/builders/card";
import { renderWithIntl } from "@/test/render";
import { CardListItem } from "./CardListItem";

function actionsButton(): HTMLElement {
  return screen.getByRole("button", { name: "Actions for Sol Ring" });
}

describe("the actions of a deck card row on a phone", () => {
  it("are closed until the player opens them, and close again", async () => {
    const user = userEvent.setup();
    renderWithIntl(<CardListItem card={aDeckCard({ name: "Sol Ring" })} />);
    expect(actionsButton()).toHaveAttribute("aria-expanded", "false");

    await user.click(actionsButton());
    expect(actionsButton()).toHaveAttribute("aria-expanded", "true");

    await user.click(actionsButton());
    expect(actionsButton()).toHaveAttribute("aria-expanded", "false");
  });

  it("are the group the button names as its own, without the remove button", () => {
    renderWithIntl(
      <CardListItem
        card={aDeckCard({ name: "Sol Ring" })}
        onMoveToSideboard={() => undefined}
        onRemove={() => undefined}
      />
    );

    const panelId = actionsButton().getAttribute("aria-controls") ?? "";
    const panel = document.getElementById(panelId);
    if (!panel) throw new Error("the button controls no element");
    const names = within(panel)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label"));

    expect(names).toEqual([
      "Change the printing of Sol Ring",
      "Move Sol Ring to Sideboard",
    ]);
  });

  it("leave a card's note marked on the row while they are closed", () => {
    renderWithIntl(
      <CardListItem
        card={aDeckCard({ name: "Sol Ring", notes: "Cut it at bracket 1" })}
        showNotes
      />
    );

    expect(screen.getByText("Cut it at bracket 1")).toBeInTheDocument();
  });
});
