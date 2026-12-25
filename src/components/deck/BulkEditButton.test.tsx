/**
 * The builder's Bulk Edit button and the dialog it loads on demand (I-71
 * slice 7), seen as a keyboard player sees them. The dialog's code is its real
 * dynamic `import()`, held back for the first press of this file; what a chunk
 * that never arrives shows is `OnDemandDialog.test.tsx`'s subject.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { holdCode } from "@/lib/async/testing/held-code";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { BulkEditButton } from "./BulkEditButton";
import { bulkEditModalCode } from "./BulkEditModalSlot";

const DECK = aDeck({
  name: "Ramp",
  cards: [aDeckCard({ id: "ring", name: "Sol Ring" })],
});

describe("BulkEditButton", () => {
  it("opens a loading dialog before the code arrives, then the list, and gives focus back on Escape", async () => {
    const releaseCode = holdCode(bulkEditModalCode);
    const user = userEvent.setup();
    renderWithProviders(<BulkEditButton deck={DECK} />);
    const button = screen.getByRole("button", { name: "Bulk Edit" });
    expect(button).toHaveAttribute("aria-haspopup", "dialog");
    expect(button).toHaveAttribute("aria-expanded", "false");

    button.focus();
    const press = user.keyboard("{Enter}");
    const loading = await screen.findByRole("status");
    expect(loading).toHaveTextContent("Loading…");
    expect(
      screen.getByRole("dialog", { name: "Bulk Edit: Ramp" })
    ).toContainElement(loading);
    await press;
    releaseCode();

    const list = await screen.findByRole("textbox");
    expect(list).toHaveDisplayValue(/^1 Sol Ring$/m);
    const dialog = screen.getByRole("dialog", { name: "Bulk Edit: Ramp" });
    await waitFor(() => expect(dialog).toContainElement(focused()));

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(button).toHaveFocus());
  });

  it("opens the list at once when the code is here, and gives focus back on Cancel", async () => {
    const user = userEvent.setup();
    renderWithProviders(<BulkEditButton deck={DECK} />);
    const button = screen.getByRole("button", { name: "Bulk Edit" });

    await user.click(button);
    const dialog = screen.getByRole("dialog", { name: "Bulk Edit: Ramp" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(button).toHaveFocus());
  });
});

/** The element with focus, `<body>` when none has it. */
function focused(): HTMLElement {
  const active = document.activeElement;
  return active instanceof HTMLElement ? active : document.body;
}
